/**
 * LiteLLM-Version der Bridge — fest gepinnt, nie „die neueste“.
 *
 * Grund: LiteLLM wurde 2026 zweimal auf PyPI kompromittiert (1.82.7/1.82.8 im
 * März, 1.107.0 am 21.10.). Ein ungepinntes `pip install litellm[proxy]` hätte
 * in diesen Zeitfenstern beim Anlegen der venv den Schadcode geholt. Ein
 * Upgrade ist deshalb eine bewusste Entscheidung: neue Version erst nach
 * einigen Tagen ohne Meldungen, PyPI-Provenance (BerriAI/project-releaser)
 * prüfen, dann hier anheben. 1.110.4 behebt CVE-2026-84377, CVE-2026-114612
 * und GHSA-g5ff-637f-6q2m (alle in der früher installierten 1.92.0).
 */
export const LITELLM_VERSION = '1.110.4';

/** Bekannt bösartige PyPI-Releases — dürfen nie gepinnt werden (Test sichert das). */
export const BOESARTIGE_LITELLM_VERSIONEN: readonly string[] = ['1.82.7', '1.82.8', '1.107.0'];

/** pip-Spezifikation für die Installation in die Bridge-venv. */
export function litellmInstallSpec(): string {
  return `litellm[proxy]==${LITELLM_VERSION}`;
}

/** Fehlt LiteLLM (null) oder weicht die installierte Version vom Pin ab? */
export function brauchtLitellmInstallation(installiert: string | null): boolean {
  return installiert !== LITELLM_VERSION;
}
