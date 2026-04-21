import sqlite3 from 'sqlite3';
import { open, Database as SqliteDatabase } from 'sqlite';
import path from 'path';

let db: SqliteDatabase | null = null;

export const initConnection = async () => {
  if (!db) {
    db = await open({
      filename: path.join(__dirname, '../../database.sqlite'),
      driver: sqlite3.Database
    });
    console.log('✅ Connecté à SQLite locale');
  }
  return db;
};

// Wrapper backward compatible avec la structure 'pg' qu'on utilisait
export const query = async (text: string, params: any[] = []) => {
  if (!db) await initConnection();
  
  // Convert pg notation ($1, $2) to sqlite notation (?, ?)
  const sqliteText = text.replace(/\$\d+/g, '?');
  
  try {
    const rows = await db!.all(sqliteText, params);
    return { rows };
  } catch (error) {
    console.error(`Erreur SQLite sur la requete: ${sqliteText}`, error);
    throw error;
  }
};

export const getDb = async () => {
  if (!db) return await initConnection();
  return db;
};
