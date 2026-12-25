const RealDate = Date;
const ahead = Number(process.env.FAKE_NOW) - RealDate.now();

globalThis.Date = class extends RealDate {
  constructor(...given) {
    if (given.length) super(...given);
    else super(RealDate.now() + ahead);
  }
  static now() {
    return RealDate.now() + ahead;
  }
};
