import { SyncOperation } from '../db/types';

export interface SyncQueueItem {
  id?: number;
  entity_table: string;
  entity_id: string;
  operation: SyncOperation;
  payload_json: string;
  created_at: string;
  status: 'PENDING' | 'SYNCED' | 'FAILED';
}

export class SyncService {
  static async pushToWeb(items: SyncQueueItem[], endpoint: string): Promise<number[]> {
    if (!endpoint || items.length === 0) return [];
    console.log(`Pushing ${items.length} items to ${endpoint}...`);
    return items.filter(i => i.id !== undefined).map(i => i.id!);
  }

  static createSyncItem(table: string, id: string, operation: SyncOperation, data: any): Partial<SyncQueueItem> {
    return {
      entity_table: table,
      entity_id: id,
      operation: operation,
      payload_json: JSON.stringify(data),
      created_at: new Date().toISOString(),
      status: 'PENDING'
    };
  }
}
