import test from 'node:test';
import assert from 'node:assert/strict';
import {metricFreshness,demoObservationTime} from '../shared/freshness.ts';
import {events} from '../shared/demo.ts';

test('sample workspaces distinguish current and delayed metric telemetry',()=>{
 assert.deepEqual(metricFreshness(events,'northwind-demo',demoObservationTime),{status:'current',evidenceId:'E05',ageMs:9*60000});
 assert.deepEqual(metricFreshness(events,'contoso-demo',demoObservationTime),{status:'delayed',evidenceId:'E06',ageMs:11*60000});
});

test('freshness uses newest metric from the selected tenant, not newest log',()=>{
 const extra={...events[3],id:'LATEST_LOG',time:'2026-01-01T09:16:00Z'};
 const all=[extra,...events].reverse();
 assert.equal(metricFreshness(all,'northwind-demo',demoObservationTime).status,'current');
 assert.equal(metricFreshness(all,'contoso-demo',demoObservationTime).status,'delayed');
});

test('exact ten-minute threshold remains current; older is delayed',()=>{
 assert.equal(metricFreshness(events,'northwind-demo','2026-01-01T09:18:00Z').status,'current');
 assert.equal(metricFreshness(events,'northwind-demo','2026-01-01T09:18:01Z').status,'delayed');
});

test('missing measurements and invalid clocks are not classified as outage',()=>{
 assert.deepEqual(metricFreshness(events,'absent',demoObservationTime),{status:'unknown',reason:'no metric'});
 assert.deepEqual(metricFreshness(events,'northwind-demo','bad'),{status:'unknown',reason:'invalid clock'});
 assert.deepEqual(metricFreshness(events,'northwind-demo','2026-01-01T09:07:00Z'),{status:'unknown',reason:'future metric timestamp'});
 assert.deepEqual(metricFreshness([{...events[1],time:'bad'}],'northwind-demo',demoObservationTime),{status:'unknown',reason:'invalid metric timestamp'});
});
