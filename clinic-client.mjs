import { language, translate as t } from './i18n.mjs';


export async function clinicRequest(path, method = 'GET', body, clinicId) {
  let response;
  try {
    response = await fetch(path, {
      method, cache: 'no-store', signal: AbortSignal.timeout(15000),
      headers: {
        ...(body === undefined ? {} : { 'Content-Type': 'application/json', 'X-ClinTempo-Language': language }),
        ...(clinicId ? { 'X-ORL-Clinic': clinicId } : {}),
      },
      ...(body === undefined ? {} : { body: JSON.stringify(body) }),
    });
  } catch {
    throw new Error(t('Lidhja me klinikën u ndërpre. Provo përsëri.'));
  }
  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    const sourceMessage = data.error || 'Kërkesa nuk u përpunua.';
    const error = new Error(t(sourceMessage));
    error.sourceMessage = sourceMessage;
    error.status = response.status;
    error.code = data.code;
    throw error;
  }
  return data;
}

export async function openClinic() {
  const initial = await clinicRequest('/api/clinic');
  let revision = initial.revision;
  let pending;
  let inFlight;
  let timer;
  let failure;
  let submitting = false;
  const notify = () => window.dispatchEvent(new Event('clinic-save-state'));
  async function drain() {
    clearTimeout(timer);
    // Each save observes the revision returned by the preceding save.
    if (!inFlight) {
      inFlight = Promise.resolve().then(async () => {
        while (pending) {
          const next = pending;
          pending = undefined;
          try {
            const saved = await clinicRequest('/api/clinic', 'PUT', { revision, store: next }, initial.clinicId);
            revision = saved.revision;
            failure = undefined;
          } catch (error) {
            pending ??= next;
            failure = error;
            throw error;
          }
        }
      }).finally(() => {
        inFlight = undefined;
        notify();
      });
    }
    return inFlight;
  }

  async function commit(operation) {
    if (submitting) throw new Error(t('Prit derisa të përfundojë ruajtja.'));
    submitting = true;
    try {
      await drain();
      const saved = await operation();
      revision = saved.revision;
      failure = undefined;
      return saved;
    } finally {
      submitting = false;
      notify();
      if (pending && !failure) void drain().catch(() => {});
    }
  }

  return {
    id: initial.clinicId,
    store: initial.store,
    profile: initial.profile,
    get error() { return failure; },
    get dirty() { return Boolean(pending || inFlight || submitting); },
    stage(store) {
      pending = store;
      clearTimeout(timer);
      timer = setTimeout(() => { if (!submitting) void drain().catch(() => {}); }, 300);
      notify();
    },
    commit(store) {
      return commit(() => clinicRequest('/api/clinic', 'PUT', { revision, store }, initial.clinicId));
    },
    registerPatient(chart) {
      return commit(() => clinicRequest('/api/patients', 'POST', chart, initial.clinicId));
    },
    async saveProfile(profile) {
      const result = await clinicRequest('/api/profile', 'PUT', profile, initial.clinicId);
      this.profile = result.profile;
    },
    async flush() {
      if (submitting) throw new Error(t('Prit derisa të përfundojë ruajtja.'));
      await drain();
    },
  };
}
