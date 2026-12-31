/** Čuvanje u telefonu. Sve ostaje u ovom browseru i nigde se ne šalje. */

export const STORES = ["reci", "lekcije", "razgovori", "stanje"] as const;
export type Store = (typeof STORES)[number];

export interface Baza {
  all<T>(store: Store): Promise<T[]>;
  get<T>(store: Store, id: number): Promise<T | undefined>;
  /** Bez id pravi nov red. Vraća id. */
  put(store: Store, row: object): Promise<number>;
  remove(store: Store, id: number): Promise<void>;
  /** Vraćanje kopije: ili uspe celo ili se ništa ne menja. */
  replace(content: Partial<Record<Store, object[]>>): Promise<void>;
}

const done = <T>(request: IDBRequest<T>) =>
  new Promise<T>((resolve, reject) => {
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });

export class PhoneBaza implements Baza {
  private opened: Promise<IDBDatabase> | null = null;

  private open(): Promise<IDBDatabase> {
    this.opened ??= (async () => {
      const request = indexedDB.open("ruski", 1);
      request.onupgradeneeded = () => {
        for (const name of STORES) request.result.createObjectStore(name, { keyPath: "id", autoIncrement: true });
      };
      const db = await done(request);
      db.onclose = () => (this.opened = null); // iPhone ume da zatvori bazu u pozadini
      return db;
    })();
    this.opened.catch(() => (this.opened = null));
    return this.opened;
  }

  private async store(name: Store, mode: IDBTransactionMode = "readonly") {
    return (await this.open()).transaction(name, mode).objectStore(name);
  }

  all = async <T>(name: Store) => done((await this.store(name)).getAll()) as Promise<T[]>;
  get = async <T>(name: Store, id: number) => done((await this.store(name)).get(id)) as Promise<T | undefined>;
  put = async (name: Store, row: object) => (await done((await this.store(name, "readwrite")).put(row))) as number;
  remove = async (name: Store, id: number) => done((await this.store(name, "readwrite")).delete(id));

  async replace(content: Partial<Record<Store, object[]>>) {
    const names = STORES.filter((name) => content[name]);
    const transaction = (await this.open()).transaction(names, "readwrite");
    const finished = new Promise<void>((resolve, reject) => {
      transaction.oncomplete = () => resolve();
      transaction.onabort = () => reject(transaction.error);
    });
    for (const name of names) {
      transaction.objectStore(name).clear();
      for (const row of content[name]!) transaction.objectStore(name).put(row);
    }
    await finished;
  }
}

/** Ista stvar u memoriji, za testove. */
export class MemoryBaza implements Baza {
  private rows = Object.fromEntries(STORES.map((name) => [name, new Map<number, object>()])) as Record<
    Store,
    Map<number, object>
  >;

  all = async <T>(name: Store) => [...this.rows[name].values()].map((row) => structuredClone(row)) as T[];
  get = async <T>(name: Store, id: number) => structuredClone(this.rows[name].get(id)) as T | undefined;
  put = async (name: Store, row: object) => {
    const id = (row as { id?: number }).id ?? Math.max(0, ...this.rows[name].keys()) + 1;
    this.rows[name].set(id, structuredClone({ ...row, id }));
    return id;
  };
  remove = async (name: Store, id: number) => void this.rows[name].delete(id);
  replace = async (content: Partial<Record<Store, object[]>>) => {
    for (const [name, rows] of Object.entries(content))
      this.rows[name as Store] = new Map(rows.map((row) => [(row as { id: number }).id, row]));
  };
}
