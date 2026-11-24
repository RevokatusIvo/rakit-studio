// Shared semantic UI journey. Runs with a Playwright Page, or the same locator
// methods on a browser-control adapter; never calls hidden application APIs.
const check = (value, message) => {
  if (!value) throw new Error(message);
};
async function until(fn, label) {
  const limit = Date.now() + 15000;
  while (Date.now() < limit) {
    try {
      if (await fn()) return;
    } catch {}
    await new Promise((r) => setTimeout(r, 150));
  }
  throw new Error("Timed out: " + label);
}
export async function runProjectJourney(ui) {
  const suffix = Date.now().toString().slice(-7);
  const name = `Browser QA ${suffix}`;
  const button = (name) => ui.getByRole("button", { name, exact: true });
  const field = (name) => ui.getByLabel(name, { exact: true });
  await button("Overview").click();
  await button("Rakit proyek baru").click();
  await field("Nama proyek").fill(name);
  await field("Nama klien").fill("Synthetic QA fixture");
  await field("Ringkasan singkat").fill(
    "Disposable test project for verifying the workspace.",
  );
  await field("Brief & ide awal").fill(
    "Situs portfolio dengan inquiry privat. Tidak ada pembayaran online. Ini data pengujian fiktif.",
  );
  await button("Buat proyek").click();
  await until(async () => await button("PRD").isVisible(), "project workspace");

  await button("PRD").click();
  await button("Tulis sendiri").click();
  await field("Editor prd").fill(
    "# UI fixture PRD\n\nOriginal requirement retained. Demo only; no client website implemented.",
  );
  await button("Simpan versi baru").click();
  await until(
    async () => await field("Versi dokumen").isVisible(),
    "PRD version saved",
  );
  await until(async () => await button("Edit").isVisible(), "editor closed");
  await button("Edit").click();
  await field("Editor prd").fill(
    "# UI fixture PRD revised\n\nOriginal requirement retained. Added mobile acceptance criteria. Demo only.",
  );
  await button("Simpan versi baru").click();
  await until(
    async () =>
      (await ui.locator(".document-source").innerText()).includes("v2"),
    "second document version",
  );
  await field("Versi dokumen").selectOption({ index: 1 });
  check(
    (await ui.locator(".document-paper").innerText()).includes(
      "no client website implemented",
    ),
    "Historical PRD text was lost",
  );

  await button("Task").click();
  await button("Tambah task").click();
  await field("Task ID").fill("QA-PLAN-01");
  await field("Feature ID").fill("QA");
  await field("Judul").fill("Verify fixture planning document");
  await field("Hasil yang harus dibuat").fill(
    "Inspect the saved historical PRD, without claiming a website was built.",
  );
  await field("Acceptance criteria").fill(
    "Historical PRD remains readable\nNo website implementation is claimed",
  );
  await field("Layer").selectOption("planning");
  await button("Simpan task").click();
  await until(
    async () => await button("Buka task").isVisible(),
    "dependency-ready task",
  );
  await button("Buka task").click();
  await button("Mulai kerjakan").click();
  await until(
    async () => await button("Selesai & terverifikasi").isVisible(),
    "active task",
  );
  check(
    !(await button("Selesai & terverifikasi").isEnabled()),
    "Empty evidence should prevent completion",
  );
  await field("Hasil verifikasi atau blocker").fill(
    "Browser QA inspected the historical PRD. It remains readable and labels the website as unimplemented.",
  );
  await button("Selesai & terverifikasi").click();
  await until(
    async () => await field("Alasan membuka kembali task").isVisible(),
    "completed task",
  );
  await button("Tutup dialog").click();

  await button("Desain").click();
  await button("Rancang prototype").click();
  await button("Siapkan prompt manual").click();
  await until(
    async () =>
      await ui.getByLabel("Tempel hasil model", { exact: false }).isVisible(),
    "manual design input",
  );
  const html =
    "<style>body{font-family:system-ui;background:#eef5f1;color:#203c34;padding:30px}h1{font-size:36px}</style><main><h1>QA prototype</h1><p>Self-contained visual fixture. No live integration.</p></main>";
  await ui
    .getByLabel("Tempel hasil model", { exact: false })
    .fill(
      JSON.stringify({
        html,
        notes: "Synthetic UI fixture.",
        spec: "# Fixture design\n\nSelf-contained responsive prototype for UI verification only.",
      }),
    );
  await button("Simpan hasil ke project").click();
  await until(
    async () =>
      await ui.locator('iframe[title="Prototype website"]').isVisible(),
    "prototype preview",
  );
  check(
    (await ui
      .locator('iframe[title="Prototype website"]')
      .getAttribute("sandbox")) === "",
    "Prototype sandbox missing",
  );
  await button("Preview mobile").click();
  check(
    (await ui.locator(".design-canvas").getAttribute("class")).includes(
      "mobile",
    ),
    "Mobile preview did not activate",
  );

  await button("Referensi").press("Enter");
  await field("Judul").fill("Synthetic meeting note");
  await field("Isi referensi").fill(
    "Keep inquiry private. No API keys or customer data in this fixture.",
  );
  await button("Simpan catatan").click();
  await until(
    async () =>
      await ui.getByText("Synthetic meeting note", { exact: true }).isVisible(),
    "reference saved",
  );

  await button("QA").click();
  await button("Mulai susun").click();
  await button("Siapkan prompt manual").click();
  await ui
    .getByLabel("Tempel hasil model", { exact: false })
    .fill(
      "# QA plan fixture\n\nClient website checks: NOT RUN. Rakit UI journey is being verified separately.",
    );
  await button("Simpan hasil ke project").click();
  await until(
    async () =>
      await ui
        .getByRole("heading", { name: "QA plan fixture", exact: true })
        .isVisible(),
    "manual QA document saved",
  );
  return {
    projectName: name,
    checks: [
      "project creation",
      "document edit/version history",
      "task creation/state/evidence",
      "manual prompt/import",
      "sandboxed design/mobile preview",
      "reference note persistence",
      "QA artifact",
    ],
  };
}
