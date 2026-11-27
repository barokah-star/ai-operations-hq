const prbServices = [
  { name: "Potong Dewasa", description: "Layanan pangkas rambut dewasa", price: "Rp25.000", code: "01" },
  { name: "Potong Anak", description: "Layanan pangkas rambut anak", price: "Rp20.000", code: "02" },
  { name: "Cukur Botak", description: "Potongan pendek hingga botak", price: "Rp30.000", code: "03" },
  { name: "Semir Hitam", description: "Pewarnaan rambut warna hitam", price: "Rp55.000", code: "04" }
];

// Data cabang yang belum dikonfirmasi sengaja tidak dilengkapi dengan alamat atau kontak rekaan.
const prbBranches = [
  { name: "Teluk Gong", detail: "Cabang 1 · Jakarta Utara", status: "Informasi harga tersedia", active: true },
  { name: "Cabang 2", detail: "Alamat dan kontak menunggu konfirmasi", status: "Detail segera dilengkapi", active: false },
  { name: "Cabang 3", detail: "Alamat dan kontak menunggu konfirmasi", status: "Detail segera dilengkapi", active: false }
];

const serviceGrid = document.querySelector("#serviceGrid");
const branchGrid = document.querySelector("#branchGrid");

serviceGrid.innerHTML = prbServices.map(service => `
  <article class="service-card">
    <span class="number">${service.code} / SERVICE</span>
    <h3>${service.name}</h3>
    <p>${service.description}</p>
    <strong>${service.price}</strong>
  </article>
`).join("");

branchGrid.innerHTML = prbBranches.map((branch, index) => `
  <article class="branch-card ${branch.active ? "active" : ""}">
    <span class="branch-index">PRB / 0${index + 1}</span>
    <h3>${branch.name}</h3>
    <p>${branch.detail}</p>
    <span class="branch-status">${branch.status}</span>
  </article>
`).join("");

document.querySelector("#year").textContent = new Date().getFullYear();

const menuToggle = document.querySelector("#menuToggle");
const mainNav = document.querySelector("#mainNav");
menuToggle.addEventListener("click", () => {
  const isOpen = mainNav.classList.toggle("open");
  menuToggle.setAttribute("aria-expanded", String(isOpen));
  menuToggle.setAttribute("aria-label", isOpen ? "Tutup navigasi" : "Buka navigasi");
});
mainNav.querySelectorAll("a").forEach(link => link.addEventListener("click", () => {
  mainNav.classList.remove("open");
  menuToggle.setAttribute("aria-expanded", "false");
}));
