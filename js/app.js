(() => {
  "use strict";
  const $ = (id) => document.getElementById(id);
  const card = $("card"),
    ctx = card.getContext("2d"),
    form = $("form");
  const download = $("download"),
    copy = $("copy"),
    status = $("status"),
    manual = $("manual");
  const VPA_RE = /^[a-zA-Z0-9.\-_]{2,256}@[a-zA-Z][a-zA-Z0-9.\-]{1,64}$/;
  const THEMES = {
    healing: {
      bg: ["#030304", "#14121c", "#3d3458"],
      ink: "#eeeaf8",
      accent: "#a996e8",
      font: "italic 600 76px 'Bodoni Moda', serif",
    },
    chrome: {
      bg: ["#f7f9fc", "#9ca6b8", "#e9edf5"],
      ink: "#0b0e15",
      accent: "#1c46d6",
      font: "900 68px Archivo, sans-serif",
    },
    mint: {
      bg: ["#02130f", "#063a2c", "#021a14"],
      ink: "#dcfff2",
      accent: "#3fe8b3",
      font: "700 62px ui-monospace, monospace",
    },
    candy: {
      bg: ["#ff5fa2", "#8c1f68", "#2a0a26"],
      ink: "#fff5fa",
      accent: "#ffd1e5",
      font: "850 70px Archivo, sans-serif",
    },
  };
  let link = "",
    payee = "";

  function buildUpiLink({ vpa, name, amount, note }) {
    const parts = [];
    const add = (key, val) => parts.push(`${key}=${encodeURIComponent(val)}`);

    add("pa", vpa);
    add("pn", name);
    if (amount) add("am", amount);
    if (note) add("tn", note);
    add("cu", "INR");

    return `upi://pay?${parts.join("&")}`;
  }

  const box = (x, y, w, h, r, fill) => {
    ctx.fillStyle = fill;
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, r);
    ctx.fill();
  };
  const text = (value, y, font, fill, x = 450) => {
    ctx.font = font;
    ctx.fillStyle = fill;
    ctx.textAlign = "center";
    ctx.fillText(value, x, y, 780);
  };

  // Surface texture for each finish. Always painted before the QR panel, never over it.
  function material(theme, t) {
    ctx.strokeStyle = ctx.fillStyle = t.accent;
    ctx.lineWidth = 2;
    if (theme === "healing")
      for (let r = 200; r < 900; r += 46) {
        ctx.globalAlpha = 0.16;
        ctx.beginPath();
        ctx.arc(900, 0, r, 0, 7);
        ctx.stroke();
      }
    if (theme === "chrome")
      for (let y = 0; y < 1200; y += 5) {
        ctx.globalAlpha = 0.05 + ((y * 37) % 11) / 70;
        ctx.fillStyle = y % 2 ? "#fff" : "#46536b";
        ctx.fillRect(0, y, 900, 1.5);
      }
    if (theme === "mint")
      for (let i = 0; i < 900; i++) {
        ctx.globalAlpha = 0.08 + (i % 5) / 20;
        ctx.fillRect((i * 137) % 900, (i * 271) % 1200, 4 + (i % 9), 3);
      }
    if (theme === "candy")
      for (let i = 0; i < 9; i++) {
        ctx.globalAlpha = 0.1;
        ctx.lineWidth = 34;
        ctx.beginPath();
        ctx.moveTo(-100, i * 180);
        ctx.bezierCurveTo(
          250,
          i * 180 - 220,
          600,
          i * 180 + 200,
          1000,
          i * 180 - 80
        );
        ctx.stroke();
      }
    ctx.globalAlpha = 1;
  }

  function draw(amount) {
    const theme = form.theme.value,
      t = THEMES[theme];
    const g = ctx.createLinearGradient(0, 0, 900, 1200);
    t.bg.forEach((c, i) => g.addColorStop(i / 2, c));
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 900, 1200);
    material(theme, t);
    text(
      ($("cardTitle").value.trim() || "SCAN TO PAY").toUpperCase(),
      150,
      t.font,
      t.ink
    );
    text(payee, 225, "600 38px Archivo, sans-serif", t.accent);
    box(100, 280, 700, 700, 36, "#fff");

    // Real QR: plain dark on white, drawn 1:1 so modules stay sharp
    let ok = false;
    if (link) {
      const qr = document.createElement("canvas");
      QRCode.toCanvas(
        qr,
        link,
        {
          width: 680,
          margin: 4,
          errorCorrectionLevel: "L",
          color: { dark: "#000000", light: "#ffffff" },
        },
        (err) => {
          ok = !err;
        }
      );
      if (ok) ctx.drawImage(qr, 450 - qr.width / 2, 630 - qr.height / 2);
    }
    if (!ok)
      text(
        link ? "Text too long for a QR" : "Your QR appears here",
        645,
        "600 34px Archivo, sans-serif",
        "#5b6272"
      );
    text(
      amount
        ? "₹" +
            Number(amount).toLocaleString("en-IN", {
              minimumFractionDigits: amount % 1 ? 2 : 0,
            })
        : "Any amount",
      1070,
      "850 60px Archivo, sans-serif",
      t.ink
    );
    text(
      ok ? $("upiId").value.trim() : "UPI",
      1135,
      "500 28px ui-monospace, monospace",
      t.ink
    );
    card.setAttribute(
      "aria-label",
      `${theme} payment card for ${payee}${ ok ? " with QR code" : ", QR not ready" }`
    );
    return ok;
  }

  function mark(el, msgId, message, fallback) {
    el.setAttribute("aria-invalid", !!message);
    $(msgId).textContent = message || fallback;
  }

  function update() {
    const vpa = $("upiId").value.trim(),
      fixed = form.mode.value === "fixed",
      raw = $("amount").value.trim();
    $("amountWrap").hidden = !fixed;
    const vpaOk = VPA_RE.test(vpa);
    const amountOk =
      !fixed || (/^\d+(\.\d{1,2})?$/.test(raw) && Number(raw) > 0);
    // Only complain once the field has been left, not on the first keystroke
    mark(
      $("upiId"),
      "upiMsg",
      !vpaOk && vpa && $("upiId").dataset.touched
        ? "Use the format name@bank, with no spaces."
        : "",
      "Check every character. This tool can’t confirm the ID exists."
    );
    mark(
      $("amount"),
      "amountMsg",
      fixed && !amountOk && raw
        ? "Enter a number above 0, with up to 2 decimals."
        : "",
      ""
    );

    payee = $("payeeName").value.trim() || "Custom-Pay user";
    const amount = fixed && amountOk ? Number(raw).toFixed(2) : "";
    link =
      vpaOk && amountOk
        ? buildUpiLink({
            vpa,
            name: payee,
            amount,
            note: $("note").value.trim(),
          })
        : "";
    const ok = draw(amount);
    const tooLong = link && !ok;
    if (tooLong) link = "";
    download.disabled = copy.disabled = !link;
    manual.hidden = true;
    status.textContent = link
      ? "Ready. Scan it once to check the name before sharing."
      : tooLong
      ? "That’s too much text for one code. Shorten the note or name."
      : !vpaOk
      ? "Enter your UPI ID to create the code."
      : "Enter the fixed amount.";
  }

  function celebrate(button, label) {
    const original = (button.dataset.label ||= button.textContent);
    button.textContent = label;
    button.classList.add("done");
    setTimeout(() => {
      button.textContent = original;
      button.classList.remove("done");
    }, 1600);
  }

  form.addEventListener("submit", (e) => e.preventDefault());
  form.addEventListener("input", (e) => {
    if (e.target.name !== "theme") return update();
    card.classList.add("swap");
    setTimeout(() => {
      update();
      card.classList.remove("swap");
    }, 180);
  });
  $("upiId").addEventListener("blur", (e) => {
    e.target.dataset.touched = 1;
    update();
  });

  download.addEventListener("click", () =>
    card.toBlob((blob) => {
      if (!blob)
        return void (status.textContent =
          "Couldn’t export the PNG in this browser.");
      const a = document.createElement("a");
      a.href = URL.createObjectURL(blob);
      a.download = `${payee .replace(/[^\p{L}\p{N}]+/gu, "-") .toLowerCase()}-qr-${form.theme.value}.png`;
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 1000);
      celebrate(download, "✓ PNG downloaded");
    })
  );

  copy.addEventListener("click", async () => {
    try {
      await navigator.clipboard.writeText(link);
      celebrate(copy, "✓ Link copied");
    } catch {
      manual.value = link;
      manual.hidden = false;
      manual.select();
      status.textContent = "Copy was blocked. The link is selected below.";
    }
  });

  if (
    matchMedia("(pointer: fine) and (prefers-reduced-motion: no-preference)")
      .matches
  ) {
    card.addEventListener("pointermove", (e) => {
      const r = card.getBoundingClientRect();
      card.style.transform = `rotateY(${ ((e.clientX - r.left) / r.width - 0.5) * 12 }deg) rotateX(${(0.5 - (e.clientY - r.top) / r.height) * 12}deg)`;
    });
    card.addEventListener("pointerleave", () => (card.style.transform = ""));
  }

  update();
  Promise.all(
    Object.values(THEMES).map((t) => document.fonts.load(t.font))
  ).then(update, update);
})();
