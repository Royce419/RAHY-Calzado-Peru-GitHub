import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {cityLightsData,nightDarkness,solarAltitude} from "../lib/globe-daylight.ts";

test("the real solar position separates day and night across the globe",()=>{
  const equinoxNoon=new Date("2026-03-20T12:00:00Z");
  assert.ok(solarAltitude(0,0,equinoxNoon)>85);
  assert.ok(solarAltitude(0,180,equinoxNoon)<-85);
});

test("city lights appear only on the nocturnal side",()=>{
  const lights=cityLightsData(new Date("2026-03-20T12:00:00Z"));
  const names=new Set(lights.features.map(feature=>feature.properties.name));
  assert.equal(names.has("Tokio"),true);
  assert.equal(names.has("Londres"),false);
  assert.ok(lights.features.length>100);
  assert.ok(lights.features.every(feature=>feature.properties.intensity>=.2&&feature.properties.intensity<=1));
});

test("night shading fades smoothly from daylight into deep night",()=>{
  const at=new Date("2026-03-20T12:00:00Z");
  assert.equal(nightDarkness(0,0,at),0);
  assert.ok(nightDarkness(0,90,at)>0&&nightDarkness(0,90,at)<1);
  assert.equal(nightDarkness(0,180,at),1);
});

test("fullscreen expands the complete globe frame instead of detaching the map canvas",()=>{
  const source=readFileSync(new URL("../app/administrador/WorldDemandGlobe.tsx",import.meta.url),"utf8");
  assert.match(source,/new FullscreenControl\(\{container:frame\.current,pseudo:true\}\)/);
  assert.match(source,/ref=\{frame\} className="ownerMapFrame ownerWorldGlobe"/);
});

test("the dark globe palette keeps the labeled geographic map",()=>{
  const source=readFileSync(new URL("../app/administrador/WorldDemandGlobe.tsx",import.meta.url),"utf8");
  assert.match(source,/tile\.openstreetmap\.org/);
  assert.match(source,/"raster-brightness-max":\.62/);
  assert.match(source,/id:"city-lights-halo"/);
});
