-- AutoDiagnose Normalized Knowledge Base Seed (28 Vehicle Models + 26 DTC Codes)

CREATE TABLE IF NOT EXISTS vehicle_catalog (
  id SERIAL PRIMARY KEY,
  brand VARCHAR(60) NOT NULL,
  model VARCHAR(80) NOT NULL,
  UNIQUE(brand, model)
);

CREATE TABLE IF NOT EXISTS dtc_knowledge_base (
  code VARCHAR(10) PRIMARY KEY,
  sensor VARCHAR(20) NOT NULL,
  description TEXT NOT NULL,
  possible_causes JSONB NOT NULL,
  recommended_actions JSONB NOT NULL
);

INSERT INTO vehicle_catalog (brand, model) VALUES
  ('TOYOTA', 'CHR'), ('TOYOTA', 'Axio'), ('TOYOTA', 'Prius'), ('TOYOTA', 'Vitz'),
  ('TOYOTA', 'Aqua'), ('TOYOTA', 'Premio'), ('TOYOTA', 'Harrier'), ('TOYOTA', 'Raize'), ('TOYOTA', 'Passo'),
  ('HONDA', 'Vezel'), ('HONDA', 'Insight'), ('HONDA', 'Insight GP1'), ('HONDA', 'Insight GP2'),
  ('HONDA', 'Insight GP3'), ('HONDA', 'Insight GP4'), ('HONDA', 'Insight GP5'), ('HONDA', 'Civic'), ('HONDA', 'CR-V'),
  ('SUZUKI', 'Wagon R'), ('SUZUKI', 'Every'), ('SUZUKI', 'Swift'), ('SUZUKI', 'Celerio'), ('SUZUKI', 'Hustler'), ('SUZUKI', 'Spacia'),
  ('NISSAN', 'Bluebird'), ('NISSAN', 'X-Trail'),
  ('MITSUBISHI', 'Outlander'),
  ('MICRO', 'MG')
ON CONFLICT (brand, model) DO NOTHING;

INSERT INTO dtc_knowledge_base (code, sensor, description, possible_causes, recommended_actions) VALUES
  ('P0120', 'TPS', 'TPS circuit malfunction', '["Sensor failure","Damaged wiring","Loose connector","Poor ground","Reference-voltage fault"]', '["Scan DTCs","Inspect connector","Check wiring continuity","Measure reference voltage and ground","Test TPS output"]'),
  ('P0121', 'TPS', 'TPS range/performance problem', '["Incorrect signal","Worn sensor track","Throttle problem","Wiring fault","Incorrect installation"]', '["Check live TPS data","Compare with throttle position","Inspect throttle body","Check wiring","Test or replace sensor if confirmed faulty"]'),
  ('P0122', 'TPS', 'TPS circuit low input', '["Signal short to ground","Open circuit","Poor connection","Failed sensor","Reference-voltage issue"]', '["Check DTCs","Inspect connector","Test signal wire","Check 5 V reference and ground","Repair wiring or replace sensor if confirmed"]'),
  ('P0123', 'TPS', 'TPS circuit high input', '["Signal short to voltage","Faulty sensor","Poor ground","Wiring damage","Connector fault"]', '["Read live data","Inspect wiring","Check signal voltage","Test ground and reference voltage","Repair circuit or replace sensor if needed"]'),
  ('P0124', 'TPS', 'TPS intermittent signal', '["Loose connector","Damaged wire","Worn sensor track","Vibration","Intermittent electrical contact"]', '["Inspect connector","Check wiring for intermittent faults","Monitor live data","Perform suitable continuity test","Repair connection or replace sensor if confirmed"]'),
  ('P0115', 'ECT', 'ECT circuit malfunction', '["Sensor failure","Wiring fault","Connector corrosion","Poor ground","Reference-circuit problem"]', '["Scan DTCs","Inspect connector","Check wiring","Measure sensor resistance against temperature specifications","Repair circuit or replace sensor if confirmed"]'),
  ('P0116', 'ECT', 'ECT range/performance problem', '["Incorrect temperature reading","Thermostat problem","Cooling-system issue","Sensor fault","Wiring fault"]', '["Check cold-engine live data","Compare with ambient temperature","Inspect coolant level safely","Test thermostat operation","Check sensor and wiring"]'),
  ('P0117', 'ECT', 'ECT circuit low input', '["Signal short to ground","Failed sensor","Damaged wiring","Poor connector","Circuit fault"]', '["Read live temperature","Inspect connector","Check signal wire","Test sensor resistance","Repair wiring or replace sensor if confirmed"]'),
  ('P0118', 'ECT', 'ECT circuit high input', '["Open signal circuit","Disconnected sensor","Damaged wiring","Poor connection","Failed sensor"]', '["Check live temperature","Inspect connector","Test circuit continuity","Check sensor resistance","Repair circuit or replace sensor if confirmed"]'),
  ('P0119', 'ECT', 'ECT intermittent signal', '["Loose connection","Broken wire","Sensor failure","Corrosion","Vibration-related fault"]', '["Inspect connector","Check wiring harness","Monitor live temperature","Test for intermittent continuity","Repair wiring or replace sensor if confirmed"]'),
  ('P0100', 'MAF', 'MAF circuit malfunction', '["Failed sensor","Wiring damage","Connector fault","Power-supply issue","Ground fault"]', '["Scan DTCs","Inspect connector","Check power and ground","Test signal output","Repair circuit or replace sensor if confirmed"]'),
  ('P0101', 'MAF', 'MAF range/performance problem', '["Dirty sensor","Intake leak","Blocked air filter","Incorrect airflow reading","Wiring fault"]', '["Read live MAF data","Inspect air filter","Check intake hoses for leaks","Clean using approved MAF cleaner if appropriate","Recheck readings and replace sensor only if confirmed faulty"]'),
  ('P0102', 'MAF', 'MAF circuit low input', '["Low signal","Damaged wire","Short to ground","Sensor contamination","Failed sensor"]', '["Monitor live data","Inspect connector","Check wiring","Test power and ground","Clean or replace sensor if testing confirms the cause"]'),
  ('P0103', 'MAF', 'MAF circuit high input', '["Signal short to voltage","Wiring fault","Failed sensor","Connector problem","Electrical interference"]', '["Check live MAF readings","Inspect wiring","Measure signal output","Test power and ground circuits","Repair circuit or replace sensor if confirmed"]'),
  ('P0104', 'MAF', 'MAF intermittent signal', '["Loose connector","Damaged wiring","Sensor failure","Vibration","Poor electrical contact"]', '["Monitor live data","Inspect connector pins","Check harness condition","Test for intermittent electrical faults","Repair wiring or replace sensor if confirmed"]'),
  ('P0105', 'MAP', 'MAP circuit malfunction', '["Sensor failure","Damaged wiring","Poor connector","Missing reference voltage","Blocked pressure passage"]', '["Scan DTCs","Inspect connector","Check reference voltage and ground","Inspect pressure passage or hose","Test sensor output and repair confirmed fault"]'),
  ('P0106', 'MAP', 'MAP range/performance problem', '["Implausible pressure reading","Intake leak","Blocked passage","Sensor fault","Wiring issue"]', '["Read live MAP data","Compare key-on and engine-running readings","Inspect intake system","Check wiring","Test or replace sensor if confirmed faulty"]'),
  ('P0107', 'MAP', 'MAP circuit low input', '["Signal short to ground","Sensor failure","Open reference circuit","Damaged wiring","Poor connector"]', '["Check live pressure data","Inspect connector","Test signal voltage","Check reference voltage and ground","Repair wiring or replace sensor if confirmed"]'),
  ('P0108', 'MAP', 'MAP circuit high input', '["Signal short to voltage","Sensor failure","Ground fault","Damaged wiring","Connector issue"]', '["Read live data","Inspect wiring","Measure signal voltage","Test ground and reference supply","Repair circuit or replace sensor if confirmed"]'),
  ('P0109', 'MAP', 'MAP intermittent signal', '["Loose connector","Damaged wiring","Intermittent sensor fault","Vibration","Poor electrical contact"]', '["Monitor MAP readings","Inspect connector","Check wiring harness","Test for intermittent signal loss","Repair connection or replace sensor if confirmed"]'),
  ('P0130', 'O2', 'O2 sensor circuit malfunction (Bank 1 Sensor 1)', '["Failed sensor","Wiring damage","Connector fault","Ground problem","Exhaust leak"]', '["Scan DTCs","Inspect connector","Check wiring","Monitor O2 live data","Test circuit and replace sensor if confirmed faulty"]'),
  ('P0131', 'O2', 'O2 sensor circuit low voltage (Bank 1 Sensor 1)', '["Signal short to ground","Sensor fault","Wiring damage","Exhaust leak","Mixture problem"]', '["Monitor O2 signal","Inspect wiring","Check for exhaust leaks","Check fuel-trim data","Test circuit and sensor before replacement"]'),
  ('P0132', 'O2', 'O2 sensor circuit high voltage (Bank 1 Sensor 1)', '["Signal short to voltage","Rich mixture","Sensor failure","Wiring fault","Fuel-system problem"]', '["Read live O2 data","Inspect wiring","Check fuel trims","Investigate rich-running conditions","Test sensor and circuit before replacement"]'),
  ('P0133', 'O2', 'O2 sensor slow response (Bank 1 Sensor 1)', '["Aging sensor","Contamination","Exhaust leak","Wiring problem","Mixture-control issue"]', '["Monitor response using suitable scan tool","Inspect sensor wiring","Check for exhaust leaks","Investigate fuel-mixture faults","Replace sensor if response testing confirms failure"]'),
  ('P0134', 'O2', 'O2 sensor no activity detected (Bank 1 Sensor 1)', '["Open circuit","Failed sensor","Disconnected connector","Heater issue","Wiring fault"]', '["Check live O2 data","Inspect connector","Test signal wiring","Check heater circuit where applicable","Repair circuit or replace sensor if confirmed"]'),
  ('P0135', 'O2', 'O2 sensor heater circuit malfunction (Bank 1 Sensor 1)', '["Failed heater element","Blown fuse","Damaged wiring","Poor connector","Power-supply fault"]', '["Scan DTCs","Inspect connector","Check relevant fuse","Test heater power, ground and resistance to specifications","Repair wiring or replace heater/sensor assembly if confirmed"]')
ON CONFLICT (code) DO NOTHING;
