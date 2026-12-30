// Erreur renvoyée au navigateur avec un code HTTP et un message lisible
export class HttpError extends Error {
  constructor(public status: number, message: string) { super(message); }
}
