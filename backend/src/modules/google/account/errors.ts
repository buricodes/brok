export class SignedOut extends Error {
  constructor() {
    super('Google signed you out.');
  }
}
export class FileGone extends Error {
  constructor() {
    super('Google does not let Brok open that file. Pick it again in Settings, Google files.');
  }
}
