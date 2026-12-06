declare module "node:sqlite" {
  export type SupportedValueType = null | number | bigint | string | Uint8Array;

  export interface StatementSync {
    all(...params: SupportedValueType[]): Record<string, unknown>[];
    get(...params: SupportedValueType[]): Record<string, unknown> | undefined;
    run(...params: SupportedValueType[]): {
      changes: number | bigint;
      lastInsertRowid: number | bigint;
    };
  }

  export class DatabaseSync {
    constructor(location: string, options?: { open?: boolean; readOnly?: boolean });
    exec(sql: string): void;
    prepare(sql: string): StatementSync;
    close(): void;
  }
}
