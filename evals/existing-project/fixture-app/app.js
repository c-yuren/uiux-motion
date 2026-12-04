const usage = [
  { day: "Mon", value: 92 }, { day: "Tue", value: 88 }, { day: "Wed", value: 95 },
  { day: "Thu", value: 84 }, { day: "Fri", value: 97 }, { day: "Sat", value: 81 }, { day: "Sun", value: 90 },
];
const activity = [];

// Bar chart: the axis starts at 80, so small differences look large.
(function drawChart() {
  const svg = document.getElementById("usage-chart");
  const min = 80, max = 100, h = 100, w = 32;
  usage.forEach((d, i) => {
    const barH = ((d.value - min) / (max - min)) * h;
    svg.insertAdjacentHTML("beforeend",
      `<rect x="${i * 38 + 6}" y="${h - barH + 4}" width="${w}" height="${barH}"></rect>` +
      `<text x="${i * 38 + 12}" y="118">${d.day}</text>`);
  });
})();

(function renderActivity() {
  const list = document.getElementById("activity");
  activity.forEach((a) => { list.insertAdjacentHTML("beforeend", `<li>${a}</li>`); });
})();

document.getElementById("sidebar-toggle").addEventListener("click", () => {
  document.getElementById("sidebar").classList.toggle("collapsed");
});

document.getElementById("profile-form").addEventListener("submit", (e) => {
  e.preventDefault();
  const email = document.getElementById("email").value;
  if (!email.includes("@")) {
    document.getElementById("form-error").textContent = "Invalid email";
    return;
  }
  document.getElementById("form-error").textContent = "";
  setTimeout(() => alert("Saved"), 800);
});

const modal = document.getElementById("invite-modal");
document.getElementById("invite-open").addEventListener("click", () => modal.classList.add("open"));
document.getElementById("invite-close").addEventListener("click", () => modal.classList.remove("open"));
document.getElementById("invite-send").addEventListener("click", () => modal.classList.remove("open"));
