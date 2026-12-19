import { testDatabaseUrl } from "./test-db.js";

// The guard that stops the test suite from wiping a real database.
describe("testDatabaseUrl guard", () => {
  const original = process.env.TEST_DATABASE_URL;
  afterEach(() => {
    // Assigning undefined would store the string "undefined", so delete instead.
    if (original === undefined) delete process.env.TEST_DATABASE_URL;
    else process.env.TEST_DATABASE_URL = original;
  });

  it("accepts a database whose name ends in _test", () => {
    process.env.TEST_DATABASE_URL = "postgres://u:p@localhost:5433/mindmark_test";
    expect(testDatabaseUrl()).toBe(process.env.TEST_DATABASE_URL);
  });

  it.each([
    "postgres://u:p@localhost:5433/mindmark",
    "postgres://u:p@localhost:5433/mindmark_test_backup",
    "postgres://u:p@localhost:5433/",
  ])("refuses %s", (url) => {
    process.env.TEST_DATABASE_URL = url;
    expect(() => testDatabaseUrl()).toThrow(/Refusing to run tests/);
  });

  it("refuses to run when TEST_DATABASE_URL is missing", () => {
    delete process.env.TEST_DATABASE_URL;
    expect(() => testDatabaseUrl()).toThrow(/TEST_DATABASE_URL is not set/);
  });
});
