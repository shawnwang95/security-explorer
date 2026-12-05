-- Scan the sample inventory with SQLite 3
-- sqlite3 -header -column :memory: < exercises/posture.sql
-- Change the scan tenant to B and compare results for account u01.
-- Then move the scan clock one second forward. Which evidence expires?

CREATE TEMP TABLE accounts (
  tenant TEXT, id TEXT, kind TEXT, active INTEGER, privileged INTEGER,
  PRIMARY KEY (tenant, id)
);
CREATE TEMP TABLE mfa_observations (
  tenant TEXT, account_id TEXT, observed_at TEXT, enrolled INTEGER NOT NULL,
  PRIMARY KEY (tenant, account_id, observed_at)
);
CREATE TEMP TABLE approved_exceptions (
  tenant TEXT, account_id TEXT, detector TEXT, expires_at TEXT,
  PRIMARY KEY (tenant, account_id, detector)
);

INSERT INTO accounts VALUES
  ('A','u01','human',1,1), ('A','u02','human',1,1), ('A','u03','human',1,1),
  ('A','u04','human',1,1), ('A','u05','human',1,1), ('A','u06','human',1,1),
  ('A','u07','human',1,1), ('A','svc','service',1,1), ('A','former','human',0,1),
  ('A','member','human',1,0), ('B','u01','human',1,1);
INSERT INTO mfa_observations VALUES
  ('A','u01','2026-01-12T11:00:00Z',0),
  ('A','u02','2026-01-11T12:00:00Z',0),
  ('A','u02','2026-01-12T11:00:00Z',1),
  ('A','u04','2026-01-11T11:59:59Z',0),
  ('A','u05','2026-01-12T11:00:00Z',0),
  ('A','u06','2026-01-12T11:00:00Z',0),
  ('A','u07','2026-01-11T12:00:00Z',0),
  ('B','u01','2026-01-12T11:05:00Z',1);
INSERT INTO approved_exceptions VALUES
  ('A','u05','privileged-human-mfa','2026-01-13T12:00:00Z'),
  ('A','u06','privileged-human-mfa','2026-01-12T12:00:00Z'),
  ('A','u01','another-rule','2026-01-13T12:00:00Z'),
  ('B','u01','privileged-human-mfa','2026-01-13T12:00:00Z');

WITH scan(tenant, detector, as_of) AS (
  VALUES ('A', 'privileged-human-mfa', '2026-01-12T12:00:00Z')
),
eligible AS (
  SELECT s.tenant, s.detector, s.as_of, a.id
  FROM scan s JOIN accounts a ON a.tenant = s.tenant
  WHERE a.kind = 'human' AND a.active = 1 AND a.privileged = 1
),
ranked AS (
  SELECT e.*, o.observed_at, o.enrolled,
         ROW_NUMBER() OVER (PARTITION BY e.tenant, e.id ORDER BY o.observed_at DESC) AS recency
  FROM eligible e
  LEFT JOIN mfa_observations o
    ON o.tenant = e.tenant AND o.account_id = e.id AND o.observed_at <= e.as_of
),
assessed AS (
  SELECT r.tenant, r.id, r.detector, r.as_of, x.expires_at,
         CASE
           WHEN r.observed_at IS NULL THEN 'unknown'
           WHEN unixepoch(r.as_of) - unixepoch(r.observed_at) > 86400 THEN 'unknown'
           WHEN r.enrolled = 1 THEN 'healthy'
           ELSE 'finding'
         END AS assessment
  FROM ranked r
  LEFT JOIN approved_exceptions x
    ON x.tenant = r.tenant AND x.account_id = r.id AND x.detector = r.detector
  WHERE r.recency = 1
),
decisions AS (
  SELECT tenant, detector, id, assessment,
         assessment = 'finding' AND (expires_at IS NULL OR expires_at <= as_of) AS publish_finding
  FROM assessed
)
SELECT tenant, id, assessment, publish_finding,
       CASE WHEN publish_finding THEN tenant || '/' || detector || '/' || id END AS finding_key
FROM decisions ORDER BY tenant, id;

-- Expected for tenant A at the supplied scan time
-- u01  finding  1     u02  healthy  0     u03  unknown  0
-- u04  unknown  0     u05  finding  0     u06  finding  1
-- u07  finding  1
-- B has one eligible account, u01, which is healthy.
