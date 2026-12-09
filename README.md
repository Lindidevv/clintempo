# ClinTempo

![ClinTempo. ENT visits, from exam to report. Clinical workspace in English and Albanian.](docs/images/clintempo-cover.jpg)

ClinTempo brings the daily work of an ear, nose, and throat clinic into one workspace. Register a patient, open the visit from the queue, record findings, and review the report before closing the encounter.

[Open ClinTempo](https://clintempo.vercel.app/account?lang=en) · [Walk through an ENT visit](docs/workflow.md) · [Deployment guide](DEPLOYMENT.md)

## See the workflow

![ClinTempo visit workspace with a fictional patient, the visit queue, and shortcuts for diagnoses, reports, and history.](docs/images/ent-visit.jpg)

| During the visit | What you can do |
| --- | --- |
| **Open the chart** | Register the patient, record allergies and medications, and book an appointment. |
| **Document the exam** | Search 17 ENT sections, mark tympanic membrane quadrants, and plot thresholds on separate right and left audiograms. |
| **Review and close** | Record diagnoses and the plan, check the report, then finalize the visit. Find closed reports in the archive. |

![Separate right and left audiograms with air and bone conduction symbols for a fictional visit.](docs/images/audiometry.jpg)

The report brings together clinician-entered findings, charts, and the plan. Print it or save it as a PDF through the browser. Referral, prescription, test-request, and certificate previews are available under **Other documents**.

<details>
<summary>See the report layout</summary>

![ENT report preview showing right and left otoscopy findings, audiograms, and a horizontal threshold table.](docs/images/report.jpg)

</details>

## Try it locally

Use Node.js 24.15 or a later 24.x release.

~~~sh
git clone https://github.com/Lindidevv/clintempo.git
cd clintempo
npm ci
npm run start:demo
~~~

Open the [local demo](http://127.0.0.1:4426/) for a visit with fictional records. Use the **Shqip / English** menu to switch languages.

To try clinic accounts, run `npm start` and open the [local sign-in page](http://127.0.0.1:4427/account). Local records are stored in SQLite. Hosted clinics use PostgreSQL and require a configured email sender for verification and recovery. [Deployment guide](DEPLOYMENT.md)

## Development

Run `npm test` for API and browser tests. The browser tests use local Chrome or Edge. Set `ORL_CHROME` if Chromium is installed elsewhere. [Design notes](DESIGN.md)
