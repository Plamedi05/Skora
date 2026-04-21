import { query } from '../config/db';

export const initDb = async () => {
  try {
    await query(`
      CREATE TABLE IF NOT EXISTS users (
        id TEXT PRIMARY KEY,
        first_name TEXT NOT NULL,
        last_name TEXT NOT NULL,
        email TEXT UNIQUE NOT NULL,
        password_hash TEXT NOT NULL,
        role TEXT DEFAULT 'HR',
        age INTEGER,
        target_position TEXT,
        is_email_confirmed INTEGER DEFAULT 0,
        confirmation_token TEXT,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
      )
    `);

    await query(`
      CREATE TABLE IF NOT EXISTS candidates (
        id TEXT PRIMARY KEY,
        first_name TEXT NOT NULL,
        last_name TEXT NOT NULL,
        email TEXT NOT NULL,
        position TEXT NOT NULL,
        status TEXT DEFAULT 'NOUVEAU',
        ai_score INTEGER,
        resume_text TEXT,
        notes TEXT,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
      )
    `);

    await query(`
      CREATE TABLE IF NOT EXISTS employees (
        id TEXT PRIMARY KEY,
        first_name TEXT NOT NULL,
        last_name TEXT NOT NULL,
        email TEXT UNIQUE NOT NULL,
        department TEXT DEFAULT 'Non assigné',
        position TEXT DEFAULT 'Non spécifié',
        start_date TEXT,
        status TEXT DEFAULT 'ACTIF',
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
      )
    `);

    await query(`
      CREATE TABLE IF NOT EXISTS documents (
        id TEXT PRIMARY KEY,
        title TEXT NOT NULL,
        type TEXT NOT NULL,
        entity_id TEXT,
        entity_type TEXT,
        content TEXT,
        file_url TEXT,
        status TEXT DEFAULT 'EN_COURS',
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP
      )
    `);

    await query(`
      CREATE TABLE IF NOT EXISTS audit_logs (
        id TEXT PRIMARY KEY,
        entity_id TEXT NOT NULL,
        entity_type TEXT NOT NULL,
        action TEXT NOT NULL,
        old_value TEXT,
        new_value TEXT,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP
      )
    `);

    await query(`
      CREATE TABLE IF NOT EXISTS evaluations (
        id TEXT PRIMARY KEY,
        candidate_id TEXT NOT NULL,
        evaluator_id TEXT NOT NULL,
        criteria_scores TEXT NOT NULL,
        overall_score REAL NOT NULL,
        feedback TEXT,
        recommendation TEXT DEFAULT 'A_REVOIR',
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP
      )
    `);

    await query(`
      CREATE TABLE IF NOT EXISTS chat_conversations (
        id TEXT PRIMARY KEY,
        current_step TEXT NOT NULL,
        status TEXT DEFAULT 'ACTIVE',
        collected_data TEXT,
        candidate_id TEXT,
        language TEXT DEFAULT 'fr',
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP
      )
    `);

    await query(`
      CREATE TABLE IF NOT EXISTS chat_messages (
        id TEXT PRIMARY KEY,
        conversation_id TEXT NOT NULL,
        sender TEXT NOT NULL,
        content TEXT NOT NULL,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP
      )
    `);

    // Approval decisions
    await query(`
      CREATE TABLE IF NOT EXISTS approvals (
        id TEXT PRIMARY KEY,
        candidate_id TEXT NOT NULL,
        decision TEXT NOT NULL,
        decided_by TEXT NOT NULL,
        comments TEXT,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP
      )
    `);

    // Onboarding tracking
    await query(`
      CREATE TABLE IF NOT EXISTS onboardings (
        id TEXT PRIMARY KEY,
        employee_id TEXT NOT NULL,
        candidate_id TEXT,
        status TEXT DEFAULT 'EN_COURS',
        start_date TEXT,
        end_date TEXT,
        tasks TEXT DEFAULT '[]',
        progress INTEGER DEFAULT 0,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
      )
    `);

    // Turnover risk tracking
    await query(`
      CREATE TABLE IF NOT EXISTS turnover_risks (
        id TEXT PRIMARY KEY,
        employee_id TEXT NOT NULL,
        risk_level TEXT DEFAULT 'LOW',
        risk_score INTEGER DEFAULT 0,
        factors TEXT DEFAULT '[]',
        alert_sent INTEGER DEFAULT 0,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
      )
    `);

    // Notifications
    await query(`
      CREATE TABLE IF NOT EXISTS notifications (
        id TEXT PRIMARY KEY,
        user_id TEXT,
        type TEXT NOT NULL,
        title TEXT NOT NULL,
        message TEXT NOT NULL,
        is_read INTEGER DEFAULT 0,
        entity_id TEXT,
        entity_type TEXT,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP
      )
    `);

    console.log('✅ Base de données initialisée (Tables SQLite prêtes)');

    // === Migrations : ajouter les colonnes manquantes sans détruire la base ===
    const migrations = [
      { table: 'documents', column: 'content', sql: 'ALTER TABLE documents ADD COLUMN content TEXT' },
      { table: 'users', column: 'age', sql: 'ALTER TABLE users ADD COLUMN age INTEGER' },
      { table: 'users', column: 'target_position', sql: 'ALTER TABLE users ADD COLUMN target_position TEXT' },
      { table: 'candidates', column: 'notes', sql: 'ALTER TABLE candidates ADD COLUMN notes TEXT' },
    ];

    for (const m of migrations) {
      try {
        const { rows } = await query(`PRAGMA table_info(${m.table})`);
        const columns = (rows as any[]).map((r: any) => r.name);
        if (!columns.includes(m.column)) {
          await query(m.sql);
          console.log(`  ↳ Migration : ${m.table}.${m.column} ajoutée`);
        }
      } catch {
        // colonne existe déjà ou table absente → ignorer
      }
    }
  } catch (error) {
    console.error('❌ Erreur lors de l\'initialisation de la BD:', error);
  }
};
