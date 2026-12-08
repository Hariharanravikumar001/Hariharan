import { Datastore } from '@zcatalyst/datastore';
import type { Request } from 'express';
import { initCatalystApp } from '../utils/catalystApp';

export type RawRow = Record<string, unknown> & { ROWID?: string | number };

export interface DataStoreDriver {
  listAll(tableName: string): Promise<RawRow[]>;
  insert(tableName: string, row: Record<string, unknown>): Promise<RawRow>;
  update(tableName: string, rowId: string, patch: Record<string, unknown>): Promise<RawRow>;
  remove(tableName: string, rowId: string): Promise<void>;
  findById(tableName: string, rowId: string): Promise<RawRow | null>;
}

export class CatalystDataStoreDriver implements DataStoreDriver {
  private readonly req: Request;

  constructor(req: Request) {
    this.req = req;
  }

  private async getDatastore() {
    const app = await initCatalystApp(this.req, 'admin');
    return new Datastore(app);
  }

  async listAll(tableName: string): Promise<RawRow[]> {
    const ds = await this.getDatastore();
    const table = ds.table(tableName);
    const rows: RawRow[] = [];
    for await (const row of table.getIterableRows()) {
      rows.push(row as RawRow);
    }
    return rows;
  }

  async findById(tableName: string, rowId: string): Promise<RawRow | null> {
    const ds = await this.getDatastore();
    const table = ds.table(tableName);
    try {
      const row = await table.getRow(rowId);
      return (row as RawRow) ?? null;
    } catch {
      return null;
    }
  }

  async insert(tableName: string, row: Record<string, unknown>): Promise<RawRow> {
    const ds = await this.getDatastore();
    const table = ds.table(tableName);
    const inserted = await table.insertRow(row);
    return inserted as RawRow;
  }

  async update(tableName: string, rowId: string, patch: Record<string, unknown>): Promise<RawRow> {
    const ds = await this.getDatastore();
    const table = ds.table(tableName);
    const updated = await table.updateRow({ ...patch, ROWID: rowId });
    return updated as RawRow;
  }

  async remove(tableName: string, rowId: string): Promise<void> {
    const ds = await this.getDatastore();
    const table = ds.table(tableName);
    await table.deleteRow(rowId);
  }
}

export class MemoryDataStoreDriver implements DataStoreDriver {
  private readonly tables = new Map<string, RawRow[]>();
  private seq = 1000;

  private getTable(name: string): RawRow[] {
    let rows = this.tables.get(name);
    if (!rows) {
      rows = [];
      this.tables.set(name, rows);
    }
    return rows;
  }

  async listAll(tableName: string): Promise<RawRow[]> {
    return this.getTable(tableName).map((r) => ({ ...r }));
  }

  async findById(tableName: string, rowId: string): Promise<RawRow | null> {
    const found = this.getTable(tableName).find((r) => String(r.ROWID) === String(rowId));
    return found ? { ...found } : null;
  }

  async insert(tableName: string, row: Record<string, unknown>): Promise<RawRow> {
    const rows = this.getTable(tableName);
    const now = new Date().toISOString();
    const newRow: RawRow = {
      ...row,
      ROWID: String(++this.seq),
      CREATEDTIME: now,
      MODIFIEDTIME: now,
    };
    rows.push(newRow);
    return { ...newRow };
  }

  async update(tableName: string, rowId: string, patch: Record<string, unknown>): Promise<RawRow> {
    const rows = this.getTable(tableName);
    const idx = rows.findIndex((r) => String(r.ROWID) === String(rowId));
    if (idx === -1) {
      throw new Error(`Row ${rowId} not found in ${tableName}`);
    }
    rows[idx] = {
      ...rows[idx],
      ...patch,
      ROWID: rows[idx].ROWID,
      MODIFIEDTIME: new Date().toISOString(),
    };
    return { ...rows[idx] };
  }

  async remove(tableName: string, rowId: string): Promise<void> {
    const rows = this.getTable(tableName);
    const idx = rows.findIndex((r) => String(r.ROWID) === String(rowId));
    if (idx !== -1) {
      rows.splice(idx, 1);
    }
  }
}
