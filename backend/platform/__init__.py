"""Cross-section application plumbing that is not itself a domain.

`backend/platform/` holds infrastructure every section (air/space/sea/comms/
sdr) and the core app depend on but none of them own: the in-process event bus
(`bus.py`), the service SDK every section runs on
(`sdk/`), the settings client, internal credentials and TLS.
"""
