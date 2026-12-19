import {execFileSync} from "node:child_process";
import {mkdtempSync, writeFileSync, rmSync} from "node:fs";
import {tmpdir} from "node:os";
import {join} from "node:path";
import assert from "node:assert/strict";
import {spawnSync} from "node:child_process";

const classes = mkdtempSync(join(tmpdir(), "brew-"));
try {
  execFileSync("javac", ["--release", "21", "-encoding", "UTF-8", "-d", classes, "Pickup.java"]);
  const demo = [100.5018, 13.7563];
  function check(args, valid) {
    const {status, stdout, stderr} = spawnSync("java",
      ["-cp", classes, "Pickup", ...args.map(String)], {encoding:"utf8"});
    assert.equal(status, 0, stderr);
    assert.equal(stderr.split("1 ถนนตัวอย่าง").length, 3);
    assert.match(stderr, /ASAP/);
    assert.equal(stderr.includes("กรุณาดูที่อยู่"), !valid);
    const data = JSON.parse(stdout);
    assert.equal(data.type, "FeatureCollection");
    assert.equal(data.features.length, valid ? 1 : 0);
    if (valid) {
      const point = data.features[0];
      assert.equal(point.type, "Feature");
      assert.equal(point.properties.demo, true);
      assert.deepEqual(point.geometry, {type:"Point", coordinates:args});
    }
    console.log("PASS", JSON.stringify(args));
    return data;
  }
  const sample = check(demo, true);
  for (const pair of [[180,90],[-180,-90],[0,0]]) check(pair,true);
  for (const pair of [[],[100],demo.toReversed(),[181,0],[-181,0],[0,-91],[0,91],["NaN",0],[1,2,3]])
    check(pair,false);
  writeFileSync("sample.geojson", JSON.stringify(sample,null,2)+"\n");
} finally {
  rmSync(classes, {recursive:true});
}