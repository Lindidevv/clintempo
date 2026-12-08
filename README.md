# ClinTempo

## Clinic pilot

The account-based version runs on Node.js 24.15 or newer. It opens in Albanian with separate clinic workspaces, a doctor profile and an empty patient list for each registration. The schedule uses Kosovo local time. Keep the pilot on fictional records.

```powershell
npm ci
npm start
```

Open [the clinic sign-in page](http://127.0.0.1:4427/account) and choose **Krijo llogari**. The loopback installation can create accounts without an email provider. It persists clinic records to `.orl-data/`. The clinic database and its local encryption key are ignored by Git.

For a hosted installation, see [Kosovo pilot deployment](DEPLOYMENT.md).

## Browser-only demonstration

An Albanian- and English-language outpatient workspace for exploring a shorter ear, nose, and throat visit workflow. It runs on Node.js without a service account or external network calls. All five patients are fictional and all editable visit data stays in the browser.

Use the **Shqip / English** menu on the dashboard or sign-in page. The choice is saved in the browser. Report labels and account emails use the selected language. Clinician-entered text stays in its original language.

```powershell
cd clinic-orl
npm run start:demo
```

Open [the local demo](http://127.0.0.1:4426/). The server binds to loopback. Set `ORL_PORT` to change the port.

Start with Arta Berisha. Enter findings under **Ekzaminimi**, add an ICD-10 sample or write a diagnosis under **Diagnozat**, and record treatment or follow-up under **Plani**. **Raporti** assembles the same information and offers browser print or PDF. Add or clear a pending diagnosis before printing the ORL report or closing the visit. **Përfundo vizitën** opens a review confirmation. A completed visit is read-only and appears under **Arkivi**. Click another patient to verify that each visit resumes where it was left.

Use fictional data only. Clearing site data resets this demonstration. The ICD-10 list is a small sample. The audiometry graphic is a demonstration plot, with purpose-specific print examples clearly marked as such. Diagnosis, therapy, and certificates require clinician entry.

From **Plani**, enter the receiving service and reason, then open **Udhëzimi** to review the referral. **Përmbledhja e terapisë** reuses the clinician-entered therapy and follow-up. Both print as clearly labeled demo documents. The treatment summary is a record of the plan entered in the visit.

Under **Veshët**, each ear has a perforation status. Select **U vërejt**, then click the membrane schematic or use the labeled checkboxes to record affected quadrants. The clinical report shows the selected regions under the correct ear and preserves an explicit **Nuk u vlerësua** entry.

Expand **Të gjitha seksionet ORL** for the 17-section inventory supplied in the reference screenshots. In **Fotot e endoskopisë / otoskopisë**, explicitly select **Në raport** for each fictional image that should appear on the A4 report.

Under **Audiometria**, expand the comparison when the same patient has an earlier completed audiometry record. The overlay shows numeric thresholds and the table compares entries by side, frequency, and conduction type. **NR** indicates an explicitly recorded no-response entry. A blank measurement is shown as **Pa matje**.

Under **Timpanometria**, enter measured pressure and volume pairs as `daPa; mL`, one pair per line for each ear. **Timpanogrami** previews the plotted trace and the input points for printing. Pressure and compliance summary fields remain available separately.

From **Rezultatet**, register a demo test request and record a result. Use **Radha e rezultateve** to find results awaiting review across visits. Record a follow-up decision and the action when follow-up is needed. Results can arrive after the visit closes. Their review remains linked to the visit and does not modify its closed clinical report. The demo does not transmit results or requests beyond the browser.

**Pacientët** lets you register a fictional patient, record whether allergy information is unavailable, absent by report, or positive, and book directly from the chart. Matching name and birth date prompts a check of the existing record. **Terminet** shows the schedule by date and flags exact slot conflicts. The new appointment opens its own encounter and appears in that day’s queue. A prior completed visit for the same patient can be reopened from **Historiku**.

**Aktiviteti** counts planned, completed, and open visits by appointment date. Select a date range, open a day’s schedule from its row, or export the daily counts as CSV. The export contains dates and totals.

After closing a visit, **Hap faturën** opens its demo checkout. Reception can add line items from the observed service catalog, record partial payments with a balance check, and open follow-up booking with the patient and suggested date prefilled. **Arkivi → Arka** lists completed visits and payment status. This is a local ledger for fictional transactions.

**Shabllonet ORL** stages demonstration prompts and links to relevant sections. Toggle a template again to remove its original appended lines while retaining clinician edits. Template placeholders are excluded from printed records. **Raporti → Dokumente të tjera** exposes the prescription preview, test-request slip and nine certificate types. Diagnosis is optional and starts excluded from certificates.

## Tests

```powershell
npm ci
npm test
```

The browser tests use local Chrome or Edge. Set `ORL_CHROME` to a Chromium-compatible executable if needed.
