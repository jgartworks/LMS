/* ============================================================
   AUTH - local browser accounts, gates the catalog below
   ============================================================ */
const USERS_KEY = 'catalog:users';
const CURRENT_USER_KEY = 'catalog:current-user';
let authTab = 'login'; // 'login' | 'register'

function showToast(message, type = 'success') {
  const container = document.getElementById('toastContainer');
  if (!container || !message) return;
  const toast = document.createElement('div');
  toast.className = `toast ${type}`;
  toast.innerHTML = `<span>${escapeHtml(message)}</span><button class="toast-close" type="button" aria-label="Dismiss notification">x</button>`;
  const dismiss = () => {
    toast.classList.add('hiding');
    setTimeout(() => toast.remove(), 200);
  };
  toast.querySelector('.toast-close').onclick = dismiss;
  container.appendChild(toast);
  setTimeout(dismiss, 3500);
}

function showConfirm({ title, message, confirmLabel = 'Confirm', onConfirm }) {
  const backdrop = document.getElementById('dialogBackdrop');
  const confirmButton = document.getElementById('dialogConfirm');
  const cancelButton = document.getElementById('dialogCancel');
  document.getElementById('dialogTitle').textContent = title;
  document.getElementById('dialogMessage').textContent = message;
  confirmButton.textContent = confirmLabel;
  backdrop.hidden = false;
  cancelButton.focus();

  const close = () => {
    backdrop.hidden = true;
    document.onkeydown = null;
  };
  cancelButton.onclick = close;
  backdrop.onclick = event => { if (event.target === backdrop) close(); };
  document.onkeydown = event => {
    if (event.key === 'Escape') {
      close();
    }
  };
  confirmButton.onclick = async () => {
    close();
    await onConfirm();
  };
}

function getUsers() {
  try {
    return JSON.parse(localStorage.getItem(USERS_KEY) || '[]');
  } catch (e) {
    return [];
  }
}

function saveUsers(users) {
  try {
    localStorage.setItem(USERS_KEY, JSON.stringify(users));
    return true;
  } catch (e) { return false; }
}

function getCurrentUser() {
  try {
    return JSON.parse(localStorage.getItem(CURRENT_USER_KEY) || 'null');
  } catch (e) { return null; }
}

function initAuth() {
  const user = getCurrentUser();
  if (user && user.email) {
    showLibrary();
  } else {
    renderAuthForm();
  }
}

function renderAuthForm(errorMsg) {
  document.getElementById('authScreen').style.display = 'flex';
  document.getElementById('libraryScreen').style.display = 'none';
  document.getElementById('authScreen').innerHTML = `
    <div class="auth-card">
      <div class="auth-title">The Card Catalog</div>
      <div class="auth-sub">Sign in to view and manage the library.</div>
      <div class="auth-tabs">
        <div class="auth-tab ${authTab === 'login' ? 'active' : ''}" id="tabLogin">Log in</div>
        <div class="auth-tab ${authTab === 'register' ? 'active' : ''}" id="tabRegister">Create account</div>
      </div>
      <div class="auth-error">${errorMsg || ''}</div>
      <div class="auth-field">
        <input id="authEmail" type="email" placeholder="email" autocomplete="username">
      </div>
      <div class="auth-field">
        <input id="authPassword" type="password" placeholder="password" autocomplete="${authTab === 'login' ? 'current-password' : 'new-password'}">
      </div>
      ${authTab === 'register' ? `
        <div class="auth-field">
          <input id="authPasswordConfirm" type="password" placeholder="confirm password" autocomplete="new-password">
        </div>
      ` : ''}
      <button class="auth-submit" id="authSubmit">${authTab === 'login' ? 'Log in' : 'Create account'}</button>
      <div class="auth-server-note">
        Saved only in this browser on this device.
      </div>
    </div>
  `;
  document.getElementById('tabLogin').onclick = () => { authTab = 'login'; renderAuthForm(); };
  document.getElementById('tabRegister').onclick = () => { authTab = 'register'; renderAuthForm(); };
  // This version uses local browser storage; no external server is required.
  document.getElementById('authSubmit').onclick = authTab === 'login' ? handleLogin : handleRegister;
  if (errorMsg) showToast(errorMsg, 'error');
}

function handleLogin() {
  const email = document.getElementById('authEmail').value.trim();
  const password = document.getElementById('authPassword').value;
  if (!email || !password) { renderAuthForm('Enter your email and password.'); return; }
  const user = getUsers().find(u => u.email.toLowerCase() === email.toLowerCase() && u.password === password);
  if (user) {
    localStorage.setItem(CURRENT_USER_KEY, JSON.stringify({ email: user.email }));
    showLibrary();
    showToast('Welcome back. You are now signed in.');
  } else {
    renderAuthForm('Log in failed. Check your email and password.');
  }
}

function handleRegister() {
  const email = document.getElementById('authEmail').value.trim();
  const password = document.getElementById('authPassword').value;
  const passwordConfirm = document.getElementById('authPasswordConfirm').value;
  if (!email || !password) { renderAuthForm('Enter an email and password.'); return; }
  if (password !== passwordConfirm) { renderAuthForm('Passwords do not match.'); return; }
  if (password.length < 8) { renderAuthForm('Password must be at least 8 characters.'); return; }
  const users = getUsers();
  if (users.some(u => u.email.toLowerCase() === email.toLowerCase())) {
    renderAuthForm('That email is already registered. Please log in.');
    return;
  }
  users.push({ email, password, createdAt: new Date().toISOString() });
  if (saveUsers(users)) {
    localStorage.setItem(CURRENT_USER_KEY, JSON.stringify({ email }));
    showLibrary();
    showToast('Account created successfully.');
  } else {
    renderAuthForm('Could not save the account in this browser.');
  }
}

function handleLogout() {
  localStorage.removeItem(CURRENT_USER_KEY);
  authTab = 'login';
  renderAuthForm();
  showToast('You have been logged out.', 'warning');
}

function showLibrary() {
  document.getElementById('authScreen').style.display = 'none';
  document.getElementById('libraryScreen').style.display = 'block';
  const user = getCurrentUser();
  const email = user && user.email ? user.email : 'reader';
  const account = getUsers().find(u => u.email.toLowerCase() === email.toLowerCase());
  document.getElementById('profileAvatar').textContent = email.charAt(0).toUpperCase();
  document.getElementById('profileEmail').textContent = email;
  document.getElementById('profileDetail').textContent = account && account.createdAt
    ? `Member since ${new Date(account.createdAt).toLocaleDateString()}`
    : 'Local library member';
  document.getElementById('profileBtn').onclick = toggleProfile;
  document.getElementById('shelfBtn').onclick = toggleShelf;
  document.getElementById('profileLogout').onclick = handleLogout;
  document.getElementById('catalogLink').onclick = () => { closeProfile(); closeShelf(); };
  loadBooks();
}

function toggleProfile() {
  const panel = document.getElementById('profilePanel');
  const button = document.getElementById('profileBtn');
  const isOpen = !panel.hidden;
  closeShelf();
  panel.hidden = isOpen;
  button.setAttribute('aria-expanded', String(!isOpen));
}

function closeProfile() {
  document.getElementById('profilePanel').hidden = true;
  document.getElementById('profileBtn').setAttribute('aria-expanded', 'false');
}

function currentUserEmail() {
  const user = getCurrentUser();
  return user && user.email ? user.email.toLowerCase() : '';
}

function borrowedCount(book) {
  return (book.loans && book.loans[currentUserEmail()]) || 0;
}

function toggleShelf() {
  const panel = document.getElementById('shelfPanel');
  const button = document.getElementById('shelfBtn');
  const isOpen = !panel.hidden;
  closeProfile();
  panel.hidden = isOpen;
  button.setAttribute('aria-expanded', String(!isOpen));
  if (!isOpen) renderShelf();
}

function closeShelf() {
  document.getElementById('shelfPanel').hidden = true;
  document.getElementById('shelfBtn').setAttribute('aria-expanded', 'false');
}

function renderShelf() {
  const list = document.getElementById('shelfList');
  const borrowedBooks = books.filter(book => borrowedCount(book) > 0);
  if (!borrowedBooks.length) {
    list.innerHTML = '<div class="shelf-empty">Your shelf is empty.</div>';
    return;
  }
  list.innerHTML = borrowedBooks.map(book => `
    <div class="shelf-book">
      <div><strong>${escapeHtml(book.title)}</strong><span>${borrowedCount(book)} borrowed</span></div>
      <button type="button" data-return-id="${attr(book.id)}">Return</button>
    </div>`).join('');
  list.querySelectorAll('[data-return-id]').forEach(button => {
    button.onclick = () => returnBook(button.dataset.returnId);
  });
}

window.addEventListener('DOMContentLoaded', initAuth);

/* ============================================================
   CATALOG - CRUD for books (unchanged, runs once signed in)
   ============================================================ */
const STORAGE_KEY = 'catalog:books';
const SAMPLE_COVER_URL = 'https://i.pinimg.com/236x/fe/d5/73/fed573ab3d73fdd6cff2a15232f9cf4d.jpg';
let books = [];
let selectedId = null;
let activeGenre = 'All';
let editingDraft = null; // holds in-progress new/edit card before save

function uid() {
  return 'b_' + Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
}

function loadBooks() {
  try {
    const savedBooks = localStorage.getItem(STORAGE_KEY);
    books = savedBooks ? JSON.parse(savedBooks) : seedBooks();
    if (!savedBooks) saveBooks();
  } catch (e) {
    books = seedBooks();
    saveBooks();
  }
  render();
}

function saveBooks() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(books));
  } catch (e) {
    console.error('save failed', e);
  }
}

function seedBooks() {
  return [
    { id: uid(), title: 'Dune', author: 'Frank Herbert', isbn: '9780441013593', genre: 'Sci-Fi', year: 1965, total: 3, available: 2, cover: SAMPLE_COVER_URL },
    { id: uid(), title: 'The Hobbit', author: 'J.R.R. Tolkien', isbn: '9780345339683', genre: 'Fantasy', year: 1937, total: 2, available: 2 },
    { id: uid(), title: 'Clean Code', author: 'Robert C. Martin', isbn: '9780132350884', genre: 'Programming', year: 2008, total: 1, available: 0 },
  ];
}

function genres() {
  const set = new Set(books.map(b => b.genre).filter(Boolean));
  return ['All', ...Array.from(set).sort()];
}

function filteredBooks() {
  const q = (document.getElementById('searchInput')?.value || '').trim().toLowerCase();
  return books
    .filter(b => activeGenre === 'All' || b.genre === activeGenre)
    .filter(b => !q || [b.title, b.author, b.isbn].join(' ').toLowerCase().includes(q))
    .sort((a, b) => a.title.localeCompare(b.title));
}

function render() {
  renderChips();
  renderEntries();
  renderCard();
}

function renderChips() {
  const wrap = document.getElementById('genreChips');
  wrap.innerHTML = '';
  genres().forEach(g => {
    const el = document.createElement('div');
    el.className = 'chip' + (g === activeGenre ? ' active' : '');
    el.textContent = g;
    el.onclick = () => { activeGenre = g; render(); };
    wrap.appendChild(el);
  });
}

function renderEntries() {
  const list = filteredBooks();
  const wrap = document.getElementById('entries');
  document.getElementById('countLine').textContent =
    `${list.length} of ${books.length} entr${books.length === 1 ? 'y' : 'ies'} shown`;

  wrap.innerHTML = '';
  if (list.length === 0) {
    wrap.innerHTML = '<div class="empty-note">No cards match. Try another search, or file a new entry.</div>';
    return;
  }
  list.forEach(b => {
    const row = document.createElement('div');
    row.className = 'entry-row' + (b.id === selectedId ? ' selected' : '');
    row.innerHTML = `
      <div class="t">${escapeHtml(b.title)}</div>
      <div class="a">${escapeHtml(b.author || 'Unknown author')}</div>
      <div class="meta">${b.genre || '-'} &#8226; ${b.available}/${b.total} available</div>
    `;
    row.onclick = () => { selectedId = b.id; editingDraft = null; render(); };
    wrap.appendChild(row);
  });
}

function renderCard() {
  const stage = document.getElementById('cardStage');
  const draft = editingDraft;
  const book = draft || books.find(b => b.id === selectedId);

  if (!book) {
    stage.innerHTML = `
      <div class="placeholder-card">
        <div class="big">Catalog is open</div>
        Select a book on the left, or add a new entry to begin.
      </div>`;
    return;
  }

  const isNew = !!draft && !books.find(b => b.id === draft.id);
  const checkedOutQty = book.total - book.available;
  const myBorrowed = borrowedCount(book);

  stage.innerHTML = `
    <div class="index-card">
      <span class="stamp ${book.available > 0 ? 'available' : ''}">${book.available > 0 ? 'On Shelf' : 'All Checked Out'}</span>

      <span class="field-label">Title</span>
      <input class="card-title-input" id="f-title" value="${attr(book.title)}" placeholder="Untitled">

      <div class="byline">by <input class="card-input" id="f-author" value="${attr(book.author)}" placeholder="Unknown author" style="width: 70%;"></div>

      <div class="cover-preview">
        <img src="${attr(book.cover || SAMPLE_COVER_URL)}" alt="Cover preview for ${attr(book.title || 'this book')}" onerror="this.style.display='none'; this.nextElementSibling.style.display='block';">
        <span class="cover-unavailable">Image preview unavailable</span>
      </div>

      <div class="grid-2">
        <div class="field">
          <span class="field-label">ISBN</span>
          <input class="card-input" id="f-isbn" value="${attr(book.isbn)}" placeholder="978-...">
        </div>
        <div class="field">
          <span class="field-label">Genre</span>
          <input class="card-input" id="f-genre" value="${attr(book.genre)}" placeholder="e.g. Fantasy">
        </div>
        <div class="field">
          <span class="field-label">Published</span>
          <input class="card-input" id="f-year" value="${book.year || ''}" placeholder="Year">
        </div>
        <div class="field">
          <span class="field-label">Checked out</span>
          <div class="card-input" style="padding-top:1px; color: var(--ink-soft);">${checkedOutQty} of ${book.total}</div>
        </div>
      </div>

      <div class="copies-row">
        <span class="field-label" style="margin:0;">Total copies</span>
        <button id="dec-total" type="button" aria-label="Decrease copies">-</button>
        <span class="copies-val">${book.total} total</span>
        <button id="inc-total" type="button" aria-label="Increase copies">+</button>
      </div>

      <div class="actions">
        ${isNew ? `
          <button class="btn primary" id="saveBtn">Save entry</button>
          <button class="btn ghost" id="cancelBtn">Cancel</button>
        ` : `
          <button class="btn primary" id="saveBtn">Save changes</button>
          ${myBorrowed > 0
            ? `<button class="btn ghost" id="returnBtn">Return my copy</button>`
            : book.available > 0
              ? `<button class="btn ghost" id="checkoutBtn">Check out a copy</button>`
              : `<button class="btn ghost" disabled>All copies checked out</button>`}
          <button class="btn danger" id="deleteBtn">Delete entry</button>
        `}
      </div>
      <div class="saved-flash" id="savedFlash"></div>
    </div>
  `;

  // wire up copy stepper (works on draft in-memory before save)
  document.getElementById('dec-total').onclick = () => {
    book.total = Math.max(0, book.total - 1);
    book.available = Math.min(book.available, book.total);
    renderCard();
  };
  document.getElementById('inc-total').onclick = () => {
    book.total += 1;
    book.available += 1;
    renderCard();
  };

  document.getElementById('saveBtn').onclick = () => saveCard(book, isNew);
  const cancelBtn = document.getElementById('cancelBtn');
  if (cancelBtn) cancelBtn.onclick = () => { editingDraft = null; render(); };

  const deleteBtn = document.getElementById('deleteBtn');
  if (deleteBtn) deleteBtn.onclick = () => deleteCard(book.id);

  const checkoutBtn = document.getElementById('checkoutBtn');
  if (checkoutBtn) checkoutBtn.onclick = () => borrowBook(book.id);

  const returnBtn = document.getElementById('returnBtn');
  if (returnBtn) returnBtn.onclick = () => returnBook(book.id);
}

async function borrowBook(id) {
  const book = books.find(item => item.id === id);
  if (!book || book.available < 1) return;
  const email = currentUserEmail();
  book.loans = book.loans || {};
  book.loans[email] = (book.loans[email] || 0) + 1;
  book.available -= 1;
  await saveBooks();
  render();
  renderShelf();
  showToast('Book added to your shelf.');
}

async function returnBook(id) {
  const book = books.find(item => item.id === id);
  const email = currentUserEmail();
  if (!book || !book.loans || !book.loans[email]) return;
  book.loans[email] -= 1;
  if (book.loans[email] === 0) delete book.loans[email];
  book.available = Math.min(book.total, book.available + 1);
  await saveBooks();
  render();
  renderShelf();
  showToast('Book returned from your shelf.');
}

async function saveCard(book, isNew, silentFlash) {
  book.title = document.getElementById('f-title').value.trim() || 'Untitled';
  book.author = document.getElementById('f-author').value.trim();
  book.isbn = document.getElementById('f-isbn').value.trim();
  book.genre = document.getElementById('f-genre').value.trim();
  book.year = parseInt(document.getElementById('f-year').value, 10) || null;

  if (isNew) {
    books.push(book);
  } else {
    const idx = books.findIndex(b => b.id === book.id);
    if (idx !== -1) books[idx] = book;
  }
  editingDraft = null;
  selectedId = book.id;
  await saveBooks();
  render();
  const flash = document.getElementById('savedFlash');
  if (flash) flash.textContent = 'Saved to the catalog.';
  showToast(silentFlash ? 'Book availability updated.' : 'Book saved to the catalog.');
}

async function deleteCard(id) {
  showConfirm({
    title: 'Delete this entry?',
    message: 'This book will be removed from your catalog. This action cannot be undone.',
    confirmLabel: 'Delete entry',
    onConfirm: async () => {
      books = books.filter(b => b.id !== id);
      selectedId = null;
      await saveBooks();
      render();
      showToast('Book entry deleted.', 'warning');
    },
  });
}

function newEntry() {
  editingDraft = {
    id: uid(),
    title: '', author: '', cover: '', isbn: '', genre: '', year: null,
    total: 1, available: 1,
  };
  selectedId = null;
  render();
}

function escapeHtml(s) {
  return (s || '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
}
function attr(s) { return escapeHtml(s); }

document.getElementById('newBtn').onclick = newEntry;
document.getElementById('searchInput').addEventListener('input', renderEntries);
