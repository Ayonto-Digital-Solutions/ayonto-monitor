// Ayonto: PENDING (retry phase, or a group waiting for a pending child) is not a confirmed
// outage. Like MAINTENANCE it counts neither as up nor as down in the uptime statistics.
// Kept in its own file so the daily upstream merge does not conflict with upstream tests.
const { describe, test } = require("node:test");
const assert = require("node:assert");
const { UptimeCalculator } = require("../../server/uptime-calculator");
const dayjs = require("dayjs");
const { UP, DOWN, PENDING, MAINTENANCE } = require("../../src/util");
dayjs.extend(require("dayjs/plugin/utc"));
dayjs.extend(require("../../server/modules/dayjs/plugin/timezone"));
dayjs.extend(require("dayjs/plugin/customParseFormat"));

describe("Ayonto: PENDING in the uptime calculator", () => {
    test("PENDING counts neither as up nor as down", async () => {
        UptimeCalculator.currentDate = dayjs.utc("2023-08-12 20:46:59");

        let c = new UptimeCalculator();
        await c.update(UP, 100);
        await c.update(PENDING);
        await c.update(DOWN);
        assert.strictEqual(c.get24Hour().uptime, 0.5);
        assert.strictEqual(c.get24Hour().avgPing, 100);
        assert.strictEqual(c.get30Day().uptime, 0.5);
        assert.strictEqual(c.get1Year().uptime, 0.5);
        assert.strictEqual(c.lastUptimeData.pending, 1);
        assert.strictEqual(c.lastHourlyUptimeData.pending, 1);
        assert.strictEqual(c.lastDailyUptimeData.pending, 1);
    });

    test("PENDING does not touch the ping average", async () => {
        UptimeCalculator.currentDate = dayjs.utc("2023-08-12 20:46:59");

        let c = new UptimeCalculator();
        await c.update(UP, 100);
        await c.update(PENDING, 999);
        await c.update(UP, 400);
        assert.strictEqual(c.get24Hour().uptime, 1);
        assert.strictEqual(c.get24Hour().avgPing, 250);
        assert.strictEqual(c.get7Day().uptime, 1);
    });

    test("PENDING keeps counting on a bucket loaded from the database", async () => {
        UptimeCalculator.currentDate = dayjs.utc("2023-08-12 20:46:59");

        let c = new UptimeCalculator();
        // As init() would load it: extras {"pending":3} spread into the bucket
        let key = c.getMinutelyKey(UptimeCalculator.currentDate);
        c.minutelyUptimeDataList[key].pending = 3;

        await c.update(PENDING);
        assert.strictEqual(c.minutelyUptimeDataList[key].pending, 4);
        assert.strictEqual(c.minutelyUptimeDataList[key].up, 0);
        assert.strictEqual(c.minutelyUptimeDataList[key].down, 0);
    });

    test("MAINTENANCE and PENDING in the same bucket", async () => {
        UptimeCalculator.currentDate = dayjs.utc("2023-08-12 20:46:59");

        let c = new UptimeCalculator();
        await c.update(MAINTENANCE);
        await c.update(PENDING);
        await c.update(UP, 50);
        assert.strictEqual(c.lastUptimeData.maintenance, 1);
        assert.strictEqual(c.lastUptimeData.pending, 1);
        assert.strictEqual(c.lastUptimeData.up, 1);
        assert.strictEqual(c.lastUptimeData.down, 0);
        assert.strictEqual(c.get24Hour().uptime, 1);
    });
});
