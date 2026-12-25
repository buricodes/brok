export interface KeyPlace {
  read(service: string, account: string): string;
  look(service: string, account: string): string;
  write(service: string, account: string, value: string): void;
  remove(service: string, account: string): void;
}

export class Locked extends Error {}
