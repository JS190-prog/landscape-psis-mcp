import assert from "node:assert/strict";
import http from "node:http";
import test from "node:test";
import { flattenPsisRecords } from "../src/landscape.js";
import { normalizeRawPsisParams, rawPsisRequest } from "../src/psisClient.js";

const PSIS_XML = `<?xml version="1.0" encoding="UTF-8"?>
<service><totalCount>2</totalCount><list>
<item><cropName><![CDATA[소나무]]></cropName><dilutUnit> 2000배 </dilutUnit><useNum>003</useNum></item>
<item><cropName>은행 &amp; 잣</cropName><useNum/></item>
</list></service>`;

test("PSIS XML responses keep text, entities and leading zeros", async () => {
  const server = http.createServer((req, res) => {
    res.writeHead(200, { "Content-Type": "application/xml; charset=utf-8" });
    res.end(PSIS_XML);
  });
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  try {
    const { port } = server.address();
    const psis = await rawPsisRequest({
      psisApiUrl: `http://127.0.0.1:${port}/psis`,
      psisApiKey: "test",
      params: { serviceCode: "SVC01" }
    });
    assert.equal(psis.ok, true);
    const rows = flattenPsisRecords(psis.items);
    assert.deepEqual(rows.map((row) => row.cropName), ["소나무", "은행 & 잣"]);
    assert.equal(rows[0].dilutUnit, "2000배");
    assert.equal(rows[0].useNum, "003");
  } finally {
    await new Promise((resolve) => server.close(resolve));
  }
});

test("raw PSIS requests keep only known PSIS query parameters", () => {
  assert.deepEqual(
    normalizeRawPsisParams({
      serviceCode: "SVC01",
      pestiBrandName: "살비왕",
      cropName: "소나무",
      diseaseWeedName: "응애류",
      redirectUrl: "https://example.invalid",
      nested: { value: true }
    }),
    {
      serviceCode: "SVC01",
      pestiBrandName: "살비왕",
      cropName: "소나무",
      diseaseWeedName: "응애류"
    }
  );
});
