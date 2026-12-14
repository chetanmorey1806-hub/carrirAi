import { query } from '../config/db.js';

export const notify = (userId, type, title, message, link = null, conn) =>
  query('INSERT INTO notifications (user_id, type, title, message, link) VALUES (?,?,?,?,?)', [userId, type, title.slice(0, 190), message.slice(0, 1000), link], conn);

export const logActivity = (userId, action, description, conn) =>
  query('INSERT INTO user_activity_logs (user_id, action, description) VALUES (?,?,?)', [userId, action, description.slice(0, 255)], conn);

/** Remind users about unfinished roadmaps with no progress in 7 days, at most once a week. */
export async function sendRoadmapReminders() {
  await query(`INSERT INTO notifications (user_id, type, title, message, link)
    SELECT r.user_id, 'roadmap', 'Pick up where you left off', CONCAT('Your roadmap "', r.title, '" has topics waiting for you.'), CONCAT('/app/roadmaps/', r.id)
    FROM learning_roadmaps r
    WHERE r.created_at < NOW() - INTERVAL 7 DAY
      AND r.id = (SELECT MAX(id) FROM learning_roadmaps WHERE user_id = r.user_id)
      AND EXISTS (SELECT 1 FROM roadmap_modules m LEFT JOIN roadmap_progress p ON p.module_id = m.id WHERE m.roadmap_id = r.id AND p.module_id IS NULL)
      AND NOT EXISTS (SELECT 1 FROM roadmap_modules m JOIN roadmap_progress p ON p.module_id = m.id WHERE m.roadmap_id = r.id AND p.completed_at > NOW() - INTERVAL 7 DAY)
      AND NOT EXISTS (SELECT 1 FROM notifications n WHERE n.user_id = r.user_id AND n.type = 'roadmap' AND n.created_at > NOW() - INTERVAL 7 DAY)`);
}
