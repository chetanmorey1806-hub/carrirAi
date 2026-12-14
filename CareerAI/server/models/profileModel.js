import { query, queryOne } from '../config/db.js';

const FIELDS = ['phone', 'date_of_birth', 'gender', 'country', 'state', 'city', 'education_level', 'qualification', 'institution', 'graduation_year',
  'experience_years', 'current_job_role', 'interests', 'hobbies', 'career_goals', 'preferred_industry', 'preferred_location', 'expected_salary'];
export const PROFILE_FIELDS = FIELDS;
export const LEVELS = { 1: 'beginner', 2: 'intermediate', 3: 'advanced' };

export const getUserSkills = (userId) => query(
  'SELECT s.id, s.name, s.type, s.category, us.level, us.updated_at FROM user_skills us JOIN skills s ON s.id = us.skill_id WHERE us.user_id = ? ORDER BY us.level DESC, s.name', [userId]);

/** Optional personal fields (gender, salary, date of birth, phone) never count against completion. */
function completion(p, skills, education) {
  const checks = {
    'Location': p.country && p.city, 'Education level': p.education_level, 'Qualification': p.qualification || education.length,
    'Interests': p.interests?.length, 'Career goals': p.career_goals, 'Preferred industry': p.preferred_industry,
    'At least 3 technical skills': skills.filter((s) => s.type === 'technical').length >= 3,
    'At least 2 soft skills': skills.filter((s) => s.type === 'soft').length >= 2,
  };
  const all = Object.entries(checks);
  return { percent: Math.round((all.filter(([, v]) => v).length / all.length) * 100), missing: all.filter(([, v]) => !v).map(([k]) => k) };
}

export async function getProfile(userId) {
  const [p, skills, education, experience] = await Promise.all([
    queryOne('SELECT u.full_name, u.email, u.role, u.email_verified_at, p.* FROM users u LEFT JOIN student_profiles p ON p.user_id = u.id WHERE u.id = ?', [userId]),
    getUserSkills(userId),
    query('SELECT id, institution, degree, field_of_study, start_year, end_year, grade FROM education_details WHERE user_id = ? ORDER BY COALESCE(end_year, 9999) DESC, id DESC', [userId]),
    query('SELECT id, company, job_title, start_date, end_date, description FROM work_experience WHERE user_id = ? ORDER BY COALESCE(end_date, "9999-12-31") DESC, id DESC', [userId]),
  ]);
  const { photo_file, user_id, created_at, updated_at, ...rest } = p;
  return { ...rest, has_photo: Boolean(photo_file), photo_version: updated_at?.getTime?.() ?? 0, interests: p.interests ?? [], hobbies: p.hobbies ?? [], skills, education, experience, completion: completion(p, skills, education) };
}

/** Latest completed result for each assessment type. */
export async function latestResults(userId) {
  const rows = await query(`SELECT a.type, r.id, r.score, r.category_scores, r.completed_at FROM assessment_results r JOIN assessments a ON a.id = r.assessment_id
    WHERE r.user_id = ? AND r.status = 'completed' ORDER BY r.completed_at, r.id`, [userId]);
  return Object.fromEntries(rows.map((r) => [r.type, r]));
}

/** Everything an AI prompt may use. Deliberately leaves out name, email, phone, date of birth, gender and exact address. */
export async function aiContext(userId) {
  const [p, results] = await Promise.all([getProfile(userId), latestResults(userId)]);
  return {
    education: { level: p.education_level, qualification: p.qualification, history: p.education.map((e) => `${e.degree}${e.field_of_study ? ` in ${e.field_of_study}` : ''}`) },
    experience: { years: p.experience_years, current_role: p.current_job_role, history: p.experience.map((e) => ({ title: e.job_title, description: e.description?.slice(0, 400) })) },
    skills: p.skills.map((s) => ({ name: s.name, type: s.type, level: LEVELS[s.level] })),
    interests: p.interests, hobbies: p.hobbies, career_goals: p.career_goals,
    preferred_industry: p.preferred_industry, country: p.country,
    aptitude: results.aptitude?.category_scores, technical_assessment: results.technical?.category_scores,
    interest_scores: results.interest?.category_scores, work_style_preferences: results.personality?.category_scores,
  };
}
