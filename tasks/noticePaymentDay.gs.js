class NoticePaymentDay extends commandBase { // eslint-disable-line no-unused-vars, no-undef

  constructor() {
    super('入金日通知バッチ');
  }

  main () {
    super.main();
  }

  /**
   * 入金日通知
   *  PM12〜1時
   */
  run() {
    Logger.log('called ' + this.constructor.name + ':run()');

    const line = new LineMessagingApi(); // eslint-disable-line no-undef
    line.pushAll(`旅費、修繕費の積み立ては【27日まで】に振り込んでね！
28日には自動振替が動くよ。
旅費: 32,000円
修繕費: 10,000円

入金が遅れると自動振替が動かないよ。忘れずにね！`);
  }
}

function noticePaymentDay () { // eslint-disable-line no-unused-vars
  const batch = new NoticePaymentDay();
  batch.main();
}