/**
 * Simulated SQLite Database Driver
 * In a real React Native app, this would be 'expo-sqlite' or 'react-native-sqlite-storage'
 */
class MockSQLite {
  private storage: Map<string, any> = new Map();

  async executeSql(sql: string, params: any[] = []): Promise<any> {
    console.log(`[SQL] ${sql} | Params: ${JSON.stringify(params)}`);
    // Simulation of table-based storage
    return [];
  }

  async run(sql: string, params: any[] = []): Promise<any> {
    console.log(`[SQL RUN] ${sql} | Params: ${JSON.stringify(params)}`);
    return { lastInsertRowId: Math.random().toString(36).substr(2, 9) };
  }

  async getRows(sql: string, params: any[] = []): Promise<any[]> {
    console.log(`[SQL GET] ${sql} | Params: ${JSON.stringify(params)}`);
    return [];
  }

  async getRow(sql: string, params: any[] = []): Promise<any> {
    console.log(`[SQL GET ONE] ${sql} | Params: ${JSON.stringify(params)}`);
    return null;
  }
}

export const db = new MockSQLite();
