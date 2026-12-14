// JSON Schemas sent to Gemini and enforced again with Ajv on the server.
const str = { type: 'string', minLength: 1 };
const strs = (minItems = 1, maxItems = 10) => ({ type: 'array', items: str, minItems, maxItems });
const obj = (properties, optional = []) => ({ type: 'object', properties, required: Object.keys(properties).filter((k) => !optional.includes(k)), additionalProperties: false });
const list = (items, minItems, maxItems) => ({ type: 'array', items, minItems, maxItems });
const score = { type: 'integer', minimum: 0, maximum: 100 };
const level = { type: 'string', enum: ['beginner', 'intermediate', 'advanced'] };

export const careerSchema = obj({
  careers: list(obj({ career_id: { type: 'integer' }, explanation: str, industry_info: str, opportunities: strs(2, 6), suggested_projects: strs(2, 4), next_steps: strs(3, 6) }), 1, 5),
});
export const skillGapSchema = obj({
  summary: str,
  plan: list(obj({ skill: str, why: str, practice_exercises: strs(2, 4) }), 0, 6),
  suggested_projects: list(obj({ name: str, description: str, skills_practised: strs(1, 6) }), 2, 4),
});
export const roadmapSchema = obj({
  title: str, summary: str, duration_weeks: { type: 'integer', minimum: 1, maximum: 104 },
  phases: list(obj({
    title: str,
    topics: list(obj({
      title: str, estimated_hours: { type: 'integer', minimum: 1, maximum: 200 }, subtopics: strs(2, 8), theory: str, practical_example: str, assignment: str,
      interview_questions: strs(1, 4), resource_ids: list({ type: 'integer' }, 0, 3),
    }), 2, 6),
    mini_project: str,
  }), 3, 6),
  major_projects: strs(1, 3),
});
export const resumeSchema = obj({
  summary: str, experience_analysis: str, education_analysis: str, detected_skills: strs(0, 40), missing_skills: strs(0, 12),
  strengths: strs(1, 6), improvements: list(obj({ issue: str, suggestion: str }), 1, 8),
  job_roles: list(obj({ role: str, reason: str }), 1, 5),
});
export const interviewQuestionsSchema = obj({ questions: list(obj({ question: str, focus_area: str }), 5, 5) });
export const interviewFeedbackSchema = obj({ score, technical_feedback: str, communication_feedback: str, better_answer: str, improvements: strs(1, 4) });
export const projectsSchema = obj({
  projects: list(obj({
    name: str, description: str, difficulty: level, category: str, technology_stack: strs(1, 10), main_features: strs(3, 8), development_steps: strs(4, 10),
    database_structure: list(obj({ table: str, columns: strs(1, 15) }), 0, 8), learning_outcomes: strs(2, 6),
  }), 3, 5),
});
