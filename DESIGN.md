# ORL workspace design

**Audience**  Albanian-speaking outpatient ORL clinicians working from a shared clinic queue. The test patient and schedule are fictional.

**Job**  Open the right chart, document findings, enter a diagnosis and plan, and review the correct report without leaving the encounter.

**Direction**  The workspace takes its visual cues from audiometry. Bilateral findings stay paired, time and identifiers use tabular figures, and a plotted point receives a brief confirmation ring on the correct ear. Two alternative concepts were a folder-like patient chart and a queue-led clinic schedule. The audiometry-led direction connects more directly to ORL without changing how clinicians navigate.

**Composition**  Desktop order is visit queue | patient and editor | clinical context. On desktop, the patient identity and visit navigation stay together while scrolling. The footer owns the next action. At phone width, the encounter comes first, the allergy stays above the editor, and Radha focuses the queue search. State changes use the URL fragment for browser Back and deep links.

**System**  Pine chrome (#102f2a), white surfaces, cool paper (#eff4f2), ink (#122e2a), a mint selection fill (#dff1e8) and a green control accent (#196653). Self-hosted Manrope is the UI face. Fields use 10px corners and the workspace uses 16px corners. Red and blue retain their established right and left ear meanings. The A4 output keeps the horizontal data tables and paired plots.

**Motion**  Interactions settle quickly using one decelerating curve. A React Bits Pill Nav-inspired fill identifies the chosen visit section, press feedback takes 120ms, and the audiogram confirmation ring lasts 260ms. The screen stays still at rest. Reduced motion keeps the same visible state and workflow with static feedback.

**Material**  Original workspace, local fixtures, and utility icons. The public DosjaMed examples inform terminology and the workflow audit. The prototype uses its own name, layout, and rendering.
