const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const test = require("node:test");
const vm = require("node:vm");

const root = path.resolve(__dirname, "../..");

function loadScript(relativePath, globals = {}) {
  const context = vm.createContext({
    Logger: { log() {} },
    commandBase: class { main() { this.run(); } },
    ...globals,
  });
  const source = fs.readFileSync(path.join(root, relativePath), "utf8");
  vm.runInContext(source, context, { filename: relativePath });
  return {
    get: (name) => vm.runInContext(name, context),
  };
}

function fixedDate(year, month, day) {
  const NativeDate = Date;
  return class FixedDate extends NativeDate {
    constructor(...args) {
      super(...(args.length ? args : [year, month, day]));
    }
  };
}

test("AccountBook report form rolls December forward to January", () => {
  const context = loadScript("classes/accountBook.js", {
    Date: fixedDate(2026, 11, 27),
    SpreadsheetApp: {
      openByUrl: () => ({ getSheetByName: () => ({}) }),
    },
    PropertiesService: {
      getScriptProperties: () => ({
        getProperty: (key) => ({
          MAIN_SHEET: "sheet-url",
          FORM_ACCOUNT_BOOK: "https://forms.example/",
        })[key] || "",
      }),
    },
  });

  const message = new (context.get("AccountBook"))().getMessage("report");
  assert.match(message, /entry\.1155173829=1(?:\n|$)/);
});

test("account book summary writes next January with the next year", () => {
  const written = [];
  const sheet = {
    getRange: (row, column) => ({
      getValues: () => [["日付"], ["食費"]],
      setValue: (value) => written.push({ row, column, value }),
    }),
    getLastRow: () => 2,
    getLastColumn: () => 2,
  };
  const context = loadScript("tasks/accountBook/accountBookSummary.js", {
    Date: fixedDate(2026, 11, 26),
  });

  new (context.get("AccountBookSummary"))().update(sheet, { 日付: "2026/12", 食費: 100 });
  assert.ok(written.some((entry) => entry.value === "2027/01"));
});

test("housework summary formats the previous day across the year boundary", () => {
  const context = loadScript("tasks/housework/notifyHouseworkSummary.js", {
    Date: fixedDate(2027, 0, 1),
    PropertiesService: {
      getScriptProperties: () => ({ getProperty: () => "sheet-url" }),
    },
  });
  const summary = {
    user1: { sumMoney: 0, didCount: {} },
    user2: { sumMoney: 0, didCount: {} },
  };

  const message = new (context.get("NotifyHouseworkSummary"))().getFormattedMessage(
    "A", "B", summary, "graph-url"
  );
  assert.match(message, /2026\/12\/24 〜 2026\/12\/31/);
});

test("January housework archive uses the previous year for December", () => {
  let archivedName;
  let deletedName;
  let deletedRows;
  const currentSheet = {
    getLastRow: () => 3,
    deleteRows: (...args) => { deletedRows = args; },
  };
  const context = loadScript("tasks/housework/archiveHouseworks.js", {
    Date: fixedDate(2027, 0, 3),
    Housework: class { getSheet() { return currentSheet; } },
    SpreadsheetApp: {
      setActiveSheet() {},
      getActiveSpreadsheet: () => ({
        duplicateActiveSheet: () => ({ setName: (name) => { archivedName = name; } }),
      }),
      openByUrl: () => ({
        getSheetByName: (name) => ({ name }),
      }),
      getActive: () => ({ deleteSheet: (sheet) => { deletedName = sheet.name; } }),
    },
    PropertiesService: {
      getScriptProperties: () => ({ getProperty: () => "sheet-url" }),
    },
  });

  new (context.get("ArchiveHouseworks"))().run();
  assert.equal(archivedName, "家事代_202612");
  assert.equal(deletedName, "家事代_202611");
  assert.deepEqual(deletedRows, [2, 2]);
});

test("payment day batch sends its reminder through the existing LINE adapter", () => {
  const sent = [];
  const context = loadScript("tasks/noticePaymentDay.gs.js", {
    LineMessagingApi: class {
      pushAll(message) { sent.push(message); }
    },
  });

  new (context.get("NoticePaymentDay"))().run();
  assert.equal(sent.length, 1);
  assert.match(sent[0], /【27日まで】/);
  assert.match(sent[0], /28日には自動振替/);
});
