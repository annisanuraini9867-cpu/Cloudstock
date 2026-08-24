/**
 * CloudStock - Modern Frontend Logic
 * Menghubungkan Kasir POS, Manajemen Stok Inventaris, dan Riwayat Transaksi.
 */

function togglePassword(targetId) {
    const id = targetId || 'password';
    const passwordInput = document.getElementById(id);
    if (!passwordInput) return;
    const type = passwordInput.getAttribute('type') === 'password' ? 'text' : 'password';
    passwordInput.setAttribute('type', type);
}

document.addEventListener('DOMContentLoaded', function () {

    // =========================================================================
    // 0. SIDEBAR & AUTH INTERACTIVE CONTROLS
    // =========================================================================
    const mobileSidebarToggle = document.getElementById('mobile-sidebar-toggle');
    const desktopSidebarToggle = document.getElementById('desktop-sidebar-toggle');
    const topbarSidebarToggle = document.getElementById('topbar-sidebar-toggle');
    const appSidebar = document.getElementById('app-sidebar');
    const appLayout = document.getElementById('app-layout');
    const sidebarBackdrop = document.getElementById('sidebar-backdrop');

    // Restore saved sidebar collapsed preference from localStorage
    const isSidebarCollapsed = localStorage.getItem('cloudstock_sidebar_collapsed') === 'true';
    if (isSidebarCollapsed && appSidebar) {
        appSidebar.classList.add('collapsed');
        if (appLayout) appLayout.classList.add('sidebar-collapsed');
    }

    function toggleDesktopSidebar() {
        if (!appSidebar) return;
        const willCollapse = !appSidebar.classList.contains('collapsed');
        appSidebar.classList.toggle('collapsed', willCollapse);
        if (appLayout) appLayout.classList.toggle('sidebar-collapsed', willCollapse);
        localStorage.setItem('cloudstock_sidebar_collapsed', willCollapse ? 'true' : 'false');
    }

    if (desktopSidebarToggle) {
        desktopSidebarToggle.addEventListener('click', toggleDesktopSidebar);
    }

    if (topbarSidebarToggle) {
        topbarSidebarToggle.addEventListener('click', toggleDesktopSidebar);
    }

    if (mobileSidebarToggle && appSidebar) {
        mobileSidebarToggle.addEventListener('click', function () {
            appSidebar.classList.toggle('open');
            if (sidebarBackdrop) {
                sidebarBackdrop.classList.toggle('hidden', !appSidebar.classList.contains('open'));
            }
        });
    }

    if (sidebarBackdrop) {
        sidebarBackdrop.addEventListener('click', function () {
            if (appSidebar) appSidebar.classList.remove('open');
            sidebarBackdrop.classList.add('hidden');
        });
    }


    // Password Toggle Buttons (.btn-toggle-password)
    document.querySelectorAll('.btn-toggle-password').forEach(btn => {
        btn.addEventListener('click', function (e) {
            e.preventDefault();
            const targetId = this.dataset.target || 'password';
            togglePassword(targetId);
        });
    });

    // Role Selection Cards in Register Form
    const roleOptions = document.querySelectorAll('.role-card-option');
    roleOptions.forEach(card => {
        const radio = card.querySelector('input[type="radio"]');
        if (radio && radio.checked) {
            card.classList.add('active');
        }
        card.addEventListener('click', function () {
            const inputRadio = this.querySelector('input[type="radio"]');
            if (inputRadio) {
                inputRadio.checked = true;
                roleOptions.forEach(c => c.classList.remove('active'));
                this.classList.add('active');
            }
        });
    });


    // =========================================================================
    // 1. GLOBAL MODAL & UTILITY FUNCTIONS
    // =========================================================================
    const globalModalOverlay = document.getElementById('global-modal-overlay');
    const globalModalMessage = document.getElementById('global-modal-message');
    const globalModalConfirm = document.getElementById('global-modal-confirm');
    const globalModalCancel = document.getElementById('global-modal-cancel');

    function openGlobalModal(options) {
        if (!globalModalOverlay || !globalModalMessage || !globalModalConfirm) return;

        const {
            message = '',
            confirmText = 'Ok',
            cancelText = null,
            onConfirm = null,
            onCancel = null
        } = options || {};

        globalModalMessage.textContent = message;
        globalModalConfirm.textContent = confirmText;

        if (cancelText) {
            globalModalCancel.classList.remove('hidden');
            globalModalCancel.textContent = cancelText;
        } else {
            globalModalCancel.classList.add('hidden');
        }

        function closeModal() {
            globalModalOverlay.classList.add('hidden');
            globalModalOverlay.setAttribute('aria-hidden', 'true');
            globalModalConfirm.removeEventListener('click', confirmHandler);
            if (globalModalCancel) {
                globalModalCancel.removeEventListener('click', cancelHandler);
            }
        }

        function confirmHandler() {
            closeModal();
            if (typeof onConfirm === 'function') onConfirm();
        }

        function cancelHandler() {
            closeModal();
            if (typeof onCancel === 'function') onCancel();
        }

        globalModalConfirm.addEventListener('click', confirmHandler);
        if (cancelText && globalModalCancel) {
            globalModalCancel.addEventListener('click', cancelHandler);
        }

        globalModalOverlay.classList.remove('hidden');
        globalModalOverlay.setAttribute('aria-hidden', 'false');
    }

    function showInfoModal(message) {
        openGlobalModal({
            message: message,
            confirmText: 'Tutup'
        });
    }

    function showConfirmModal(message, onConfirm, onCancel) {
        openGlobalModal({
            message: message,
            confirmText: 'Ya, Lanjutkan',
            cancelText: 'Batal',
            onConfirm: onConfirm,
            onCancel: onCancel
        });
    }

    function formatRupiah(value) {
        const amount = Number(value) || 0;
        const isNegative = amount < 0;
        const absolute = Math.abs(amount);
        const formatted = absolute.toFixed(0).replace(/\B(?=(\d{3})+(?!\d))/g, '.');
        return (isNegative ? '-Rp ' : 'Rp ') + formatted;
    }

    function parseCurrencyInput(value) {
        if (!value) return 0;
        const normalized = value.toString().trim().replace(/\./g, '').replace(',', '.').replace(/[^0-9.-]/g, '');
        return Number(normalized) || 0;
    }


    // =========================================================================
    // 2. MODUL KASIR / POS
    // =========================================================================
    const isKasirPage = document.body.classList.contains('page-kasir') || document.getElementById('cart-table-body');

    if (isKasirPage) {
        const searchInput = document.getElementById('global-item-search');
        const suggestionsBox = document.getElementById('search-suggestions');
        const openCatalogBtn = document.getElementById('open-catalog-btn');
        const topAddButton = document.getElementById('top-add-item');
        const cartBody = document.getElementById('cart-table-body');
        const cartBadge = document.getElementById('cart-item-badge');
        const clearCartBtn = document.getElementById('clear-cart-btn');
        const totalAmountEl = document.getElementById('total-amount');
        const receivedAmountInput = document.getElementById('received-amount');
        const changeAmountEl = document.getElementById('change-amount');
        const paymentButtons = document.querySelectorAll('.payment-method-button');
        const finishButton = document.getElementById('finish-transaction');
        const actionMessage = document.getElementById('kasir-action-message');
        const quickCashButtons = document.querySelectorAll('.quick-cash-btn');
        const cashPaymentFields = document.getElementById('cash-payment-fields');
        const qrisActiveBanner = document.getElementById('qris-active-banner');
        const btnReopenQris = document.getElementById('btn-reopen-qris');

        // Modal Elements: Quantity Picker
        const qtyPickerModal = document.getElementById('qty-picker-modal');
        const closeQtyModal = document.getElementById('close-qty-modal');
        const cancelQtyModal = document.getElementById('cancel-qty-modal');
        const confirmAddQtyBtn = document.getElementById('confirm-add-qty-btn');
        const pickerProdName = document.getElementById('picker-prod-name');
        const pickerProdCode = document.getElementById('picker-prod-code');
        const pickerProdPrice = document.getElementById('picker-prod-price');
        const pickerProdStock = document.getElementById('picker-prod-stock');
        const pickerQtyInput = document.getElementById('picker-qty-input');
        const pickerBtnMinus = document.getElementById('picker-btn-minus');
        const pickerBtnPlus = document.getElementById('picker-btn-plus');
        const pickerSubtotalVal = document.getElementById('picker-subtotal-val');
        const pickerChipMax = document.getElementById('picker-chip-max');
        const qtyChips = document.querySelectorAll('.quick-qty-chips .qty-chip:not(.chip-max)');

        // Modal Elements: QRIS
        const qrisModal = document.getElementById('qris-modal');
        const closeQrisModal = document.getElementById('close-qris-modal');
        const cancelQrisModal = document.getElementById('cancel-qris-modal');
        const btnConfirmQrisPaid = document.getElementById('btn-confirm-qris-paid');
        const qrisModalTotalVal = document.getElementById('qris-modal-total-val');

        // Modal Elements: Add Custom Item & Catalog
        const addItemModal = document.getElementById('add-item-modal');
        const cancelAddItem = document.getElementById('cancel-add-item');
        const addItemForm = document.getElementById('add-item-form');
        const newItemName = document.getElementById('new-item-name');
        const newItemCode = document.getElementById('new-item-code');
        const newItemPrice = document.getElementById('new-item-price');
        const newItemQty = document.getElementById('new-item-qty');

        const catalogModal = document.getElementById('catalog-modal');
        const closeCatalogModal = document.getElementById('close-catalog-modal');
        const catalogSearchInput = document.getElementById('catalog-search-input');
        const catalogGrid = document.getElementById('catalog-items-grid');

        const receiptModal = document.getElementById('receipt-modal');
        const modalPrintReceiptBtn = document.getElementById('modal-print-receipt-btn');
        const modalNewTrxBtn = document.getElementById('modal-new-trx-btn');

        let cartItems = []; // List of { id_barang, nama_barang, kode_barang, harga, jumlah, max_stok }
        let inventoryCache = [];
        let pendingPickerItem = null;
        let selectedPaymentMethod = 'Tunai';

        function showKasirToast(text, isError = false) {
            if (actionMessage) {
                actionMessage.textContent = text;
                actionMessage.style.display = 'flex';
                actionMessage.className = `kasir-toast-message ${isError ? 'error' : 'success'}`;
                setTimeout(() => {
                    actionMessage.style.display = 'none';
                }, 3500);
            }
        }

        function updateCartUI() {
            if (!cartBody) return;
            cartBody.innerHTML = '';

            if (cartItems.length === 0) {
                cartBody.innerHTML = `
                    <tr id="empty-cart-row">
                        <td colspan="5" class="muted" style="text-align:center;padding:48px 16px;">
                            <div style="font-size:2.4rem;margin-bottom:8px">🛒</div>
                            <div style="font-weight:700;color:#1e3f66;font-size:1.05rem">Keranjang Belanja Masih Kosong</div>
                            <div style="color:#6e85a3;font-size:0.9rem;margin-top:4px">Ketik nama / scan barcode di atas, atau klik tombol "Pilih dari Stok".</div>
                        </td>
                    </tr>
                `;
                if (cartBadge) cartBadge.textContent = '0 Item';
                if (clearCartBtn) clearCartBtn.style.display = 'none';
                if (totalAmountEl) totalAmountEl.textContent = 'Rp 0';
                updateChangeAmount();
                return;
            }

            let totalCount = 0;
            let grandTotal = 0;

            cartItems.forEach((item, index) => {
                totalCount += item.jumlah;
                const subtotal = item.harga * item.jumlah;
                grandTotal += subtotal;

                const tr = document.createElement('tr');
                tr.innerHTML = `
                    <td>
                        <div class="cart-item-name font-bold">${escapeHtml(item.nama_barang)}</div>
                        <small class="muted">${escapeHtml(item.kode_barang || '-')}</small>
                    </td>
                    <td>${formatRupiah(item.harga)}</td>
                    <td style="text-align:center">
                        <div class="qty-stepper">
                            <button type="button" class="stepper-btn btn-qty-minus" data-index="${index}">−</button>
                            <span class="stepper-qty">${item.jumlah}</span>
                            <button type="button" class="stepper-btn btn-qty-plus" data-index="${index}">+</button>
                        </div>
                    </td>
                    <td class="font-bold" style="color:#0d53a8">${formatRupiah(subtotal)}</td>
                    <td style="text-align:center">
                        <button type="button" class="icon-button delete-cart-row" data-index="${index}" title="Hapus Item">
                            <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                                <polyline points="3 6 5 6 21 6"></polyline>
                                <path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"></path>
                                <path d="M10 11v6"></path>
                                <path d="M14 11v6"></path>
                            </svg>
                        </button>
                    </td>
                `;
                cartBody.appendChild(tr);
            });

            if (cartBadge) cartBadge.textContent = `${totalCount} Item`;
            if (clearCartBtn) clearCartBtn.style.display = 'inline-flex';
            if (totalAmountEl) totalAmountEl.textContent = formatRupiah(grandTotal);

            attachCartRowEvents();
            updateChangeAmount();
        }

        function attachCartRowEvents() {
            document.querySelectorAll('.btn-qty-plus').forEach(btn => {
                btn.addEventListener('click', function () {
                    const idx = Number(this.dataset.index);
                    const item = cartItems[idx];
                    if (item.max_stok !== undefined && item.jumlah >= item.max_stok) {
                        showKasirToast(`Stok maksimal untuk '${item.nama_barang}' adalah ${item.max_stok}.`, true);
                        return;
                    }
                    item.jumlah += 1;
                    updateCartUI();
                });
            });

            document.querySelectorAll('.btn-qty-minus').forEach(btn => {
                btn.addEventListener('click', function () {
                    const idx = Number(this.dataset.index);
                    if (cartItems[idx].jumlah > 1) {
                        cartItems[idx].jumlah -= 1;
                        updateCartUI();
                    } else {
                        cartItems.splice(idx, 1);
                        updateCartUI();
                        showKasirToast('Barang dihapus dari keranjang.');
                    }
                });
            });

            document.querySelectorAll('.delete-cart-row').forEach(btn => {
                btn.addEventListener('click', function () {
                    const idx = Number(this.dataset.index);
                    const item = cartItems[idx];
                    cartItems.splice(idx, 1);
                    updateCartUI();
                    showKasirToast(`'${item.nama_barang}' dihapus dari keranjang.`);
                });
            });
        }

              // =========================================================================
        // COMPACT QUANTITY PICKER MODAL WORKFLOW
        // =========================================================================
        function openQuantityPicker(item) {
            if (!item) return;
            const maxStock = item.stok !== undefined ? Number(item.stok) : undefined;
            if (maxStock !== undefined && maxStock <= 0) {
                showKasirToast(`Stok '${item.nama_barang}' sedang habis (0).`, true);
                return;
            }

            // Otomatis sembunyikan popup katalog stok barang
            if (catalogModal) {
                catalogModal.classList.add('hidden');
                catalogModal.setAttribute('aria-hidden', 'true');
            }

            pendingPickerItem = item;
            if (pickerProdName) pickerProdName.textContent = item.nama_barang;
            if (pickerProdPrice) pickerProdPrice.textContent = formatRupiah(item.harga);

            if (pickerQtyInput) {
                pickerQtyInput.value = 1;
                pickerQtyInput.max = maxStock !== undefined ? maxStock : 9999;
            }

            if (qtyPickerModal) {
                qtyPickerModal.classList.remove('hidden');
                qtyPickerModal.setAttribute('aria-hidden', 'false');
                setTimeout(() => {
                    if (pickerQtyInput) {
                        pickerQtyInput.focus();
                        pickerQtyInput.select();
                    }
                }, 100);
            }
        }

        function closeQuantityPicker() {
            if (qtyPickerModal) {
                qtyPickerModal.classList.add('hidden');
                qtyPickerModal.setAttribute('aria-hidden', 'true');
            }
            pendingPickerItem = null;
        }

        if (pickerBtnMinus) {
            pickerBtnMinus.addEventListener('click', function () {
                if (!pickerQtyInput) return;
                let cur = parseInt(pickerQtyInput.value, 10) || 1;
                if (cur > 1) {
                    pickerQtyInput.value = cur - 1;
                }
            });
        }

        if (pickerBtnPlus) {
            pickerBtnPlus.addEventListener('click', function () {
                if (!pickerQtyInput || !pendingPickerItem) return;
                let cur = parseInt(pickerQtyInput.value, 10) || 1;
                const max = pendingPickerItem.stok !== undefined ? Number(pendingPickerItem.stok) : 9999;
                if (cur < max) {
                    pickerQtyInput.value = cur + 1;
                } else {
                    showKasirToast(`Stok maksimal adalah ${max}.`, true);
                }
            });
        }

        if (pickerQtyInput) {
            pickerQtyInput.addEventListener('keydown', function (e) {
                if (e.key === 'Enter') {
                    e.preventDefault();
                    if (confirmAddQtyBtn) confirmAddQtyBtn.click();
                }
            });
        }

        if (closeQtyModal) closeQtyModal.addEventListener('click', closeQuantityPicker);
        if (cancelQtyModal) cancelQtyModal.addEventListener('click', closeQuantityPicker);

        if (confirmAddQtyBtn) {
            confirmAddQtyBtn.addEventListener('click', function () {
                if (!pendingPickerItem) return;
                let qty = parseInt(pickerQtyInput ? pickerQtyInput.value : '1', 10) || 1;
                if (qty < 1) qty = 1;
                const max = pendingPickerItem.stok !== undefined ? Number(pendingPickerItem.stok) : 9999;
                if (max > 0 && qty > max) qty = max;

                const itemToAdd = { ...pendingPickerItem, jumlah: qty };
                addItemToCart(itemToAdd);
                closeQuantityPicker();
                showKasirToast(`✅ Berhasil menambahkan ${qty}x '${itemToAdd.nama_barang}' ke keranjang!`);
            });
        }

        function addItemToCart(item) {
            const addQty = item.jumlah || 1;
            const existingIndex = cartItems.findIndex(ci => 
                (item.id_barang && ci.id_barang === item.id_barang) || 
                (item.kode_barang && ci.kode_barang === item.kode_barang)
            );

            if (existingIndex > -1) {
                const existing = cartItems[existingIndex];
                if (existing.max_stok !== undefined && (existing.jumlah + addQty) > existing.max_stok) {
                    showKasirToast(`Stok tidak mencukupi untuk menambah '${existing.nama_barang}'. Maks: ${existing.max_stok}`, true);
                    return;
                }
                existing.jumlah += addQty;
            } else {
                if (item.max_stok !== undefined && item.max_stok <= 0) {
                    showKasirToast(`Stok '${item.nama_barang}' sedang habis (0).`, true);
                    return;
                }
                cartItems.push({
                    id_barang: item.id_barang || null,
                    nama_barang: item.nama_barang,
                    kode_barang: item.kode_barang || '',
                    harga: Number(item.harga) || 0,
                    jumlah: addQty,
                    max_stok: item.stok !== undefined ? Number(item.stok) : undefined
                });
            }

            updateCartUI();
        }

        if (clearCartBtn) {
            clearCartBtn.addEventListener('click', function () {
                showConfirmModal('Kosongkan semua daftar belanja kasir?', function () {
                    cartItems = [];
                    updateCartUI();
                    showKasirToast('Keranjang belanja dikosongkan.');
                });
            });
        }

        // Live Barcode / Item Search with Auto-suggest
        let searchTimeout = null;

        if (searchInput && suggestionsBox) {
            searchInput.addEventListener('input', function () {
                const query = this.value.trim();
                clearTimeout(searchTimeout);

                if (!query) {
                    suggestionsBox.classList.add('hidden');
                    suggestionsBox.innerHTML = '';
                    return;
                }

                searchTimeout = setTimeout(async () => {
                    try {
                        const res = await fetch(`/api/barang?search=${encodeURIComponent(query)}`);
                        if (!res.ok) return;
                        const items = await res.json();
                        renderSuggestions(items, query);
                    } catch (e) {
                        console.error('Error fetching search suggestions:', e);
                    }
                }, 150);
            });

            searchInput.addEventListener('keydown', async function (e) {
                if (e.key === 'Enter') {
                    e.preventDefault();
                    const query = this.value.trim();
                    if (!query) return;

                    try {
                        const res = await fetch(`/api/barang?search=${encodeURIComponent(query)}`);
                        if (res.ok) {
                            const items = await res.json();
                            if (items && items.length > 0) {
                                const exact = items.find(it => it.kode_barang.toLowerCase() === query.toLowerCase()) || items[0];
                                searchInput.value = '';
                                suggestionsBox.classList.add('hidden');
                                openQuantityPicker(exact);
                            } else {
                                showKasirToast(`Barang '${query}' tidak ditemukan di stok.`, true);
                            }
                        }
                    } catch (e) {
                        console.error('Search error on enter:', e);
                    }
                }
            });

            document.addEventListener('click', function (e) {
                if (!suggestionsBox.contains(e.target) && e.target !== searchInput) {
                    suggestionsBox.classList.add('hidden');
                }
            });
        }

        function renderSuggestions(items, query) {
            if (!suggestionsBox) return;
            if (!items || items.length === 0) {
                suggestionsBox.innerHTML = `
                    <div class="suggestion-item no-match">
                        <span>Tidak ditemukan barang dengan kata kunci "${escapeHtml(query)}"</span>
                    </div>
                `;
                suggestionsBox.classList.remove('hidden');
                return;
            }

            suggestionsBox.innerHTML = items.slice(0, 6).map(item => `
                <div class="suggestion-item" data-id="${item.id_barang}">
                    <div class="sugg-left">
                        <div class="sugg-name font-bold">${escapeHtml(item.nama_barang)}</div>
                        <div class="sugg-code muted">Kode: ${escapeHtml(item.kode_barang)} • Stok: ${item.stok}</div>
                    </div>
                    <div class="sugg-right">
                        <div class="sugg-price font-bold">${formatRupiah(item.harga)}</div>
                        <span class="sugg-add-badge">+ Pilih</span>
                    </div>
                </div>
            `).join('');

            suggestionsBox.querySelectorAll('.suggestion-item:not(.no-match)').forEach(el => {
                el.addEventListener('click', function () {
                    const id = Number(this.dataset.id);
                    const selected = items.find(it => it.id_barang === id);
                    if (selected) {
                        if (searchInput) searchInput.value = '';
                        suggestionsBox.classList.add('hidden');
                        openQuantityPicker(selected);
                    }
                });
            });

            suggestionsBox.classList.remove('hidden');
        }

        // Product Catalog Modal
        if (openCatalogBtn && catalogModal) {
            openCatalogBtn.addEventListener('click', async function () {
                catalogModal.classList.remove('hidden');
                catalogModal.setAttribute('aria-hidden', 'false');
                if (catalogSearchInput) {
                    catalogSearchInput.value = '';
                    catalogSearchInput.focus();
                }
                loadCatalogItems();
            });
        }

        if (closeCatalogModal && catalogModal) {
            closeCatalogModal.addEventListener('click', function () {
                catalogModal.classList.add('hidden');
                catalogModal.setAttribute('aria-hidden', 'true');
            });
        }

        async function loadCatalogItems(searchQuery = '') {
            if (!catalogGrid) return;
            catalogGrid.innerHTML = '<div class="catalog-loading">Memuat inventaris...</div>';

            try {
                const url = searchQuery ? `/api/barang?search=${encodeURIComponent(searchQuery)}` : '/api/barang';
                const res = await fetch(url);
                if (!res.ok) throw new Error('Gagal mengambil data katalog');
                inventoryCache = await res.json();
                renderCatalogGrid(inventoryCache);
            } catch (e) {
                catalogGrid.innerHTML = `<div class="catalog-empty">Gagal memuat barang: ${e.message}</div>`;
            }
        }

        function renderCatalogGrid(items) {
            if (!catalogGrid) return;
            if (!items || items.length === 0) {
                catalogGrid.innerHTML = '<div class="catalog-empty">Tidak ada barang yang cocok.</div>';
                return;
            }

            catalogGrid.innerHTML = items.map(item => `
                <div class="catalog-card" data-id="${item.id_barang}">
                    <div class="catalog-card-header">
                        <span class="catalog-code-pill">${escapeHtml(item.kode_barang)}</span>
                        <span class="catalog-stock-pill ${item.stok <= (item.stok_minimum || 5) ? 'low' : ''}">Stok: ${item.stok}</span>
                    </div>
                    <div class="catalog-card-name font-bold">${escapeHtml(item.nama_barang)}</div>
                    <div class="catalog-card-footer">
                        <div class="catalog-card-price">${formatRupiah(item.harga)}</div>
                        <button type="button" class="primary-button catalog-add-btn" data-id="${item.id_barang}">+ Pilih</button>
                    </div>
                </div>
            `).join('');

            catalogGrid.querySelectorAll('.catalog-add-btn').forEach(btn => {
                btn.addEventListener('click', function (e) {
                    e.stopPropagation();
                    const id = Number(this.dataset.id);
                    const item = items.find(it => it.id_barang === id);
                    if (item) openQuantityPicker(item);
                });
            });

            catalogGrid.querySelectorAll('.catalog-card').forEach(card => {
                card.addEventListener('click', function () {
                    const id = Number(this.dataset.id);
                    const item = items.find(it => it.id_barang === id);
                    if (item) openQuantityPicker(item);
                });
            });
        }

        if (catalogSearchInput) {
            catalogSearchInput.addEventListener('input', function () {
                const query = this.value.toLowerCase().trim();
                const filtered = inventoryCache.filter(it => 
                    it.nama_barang.toLowerCase().includes(query) || 
                    it.kode_barang.toLowerCase().includes(query)
                );
                renderCatalogGrid(filtered);
            });
        }

        // Custom Item Add Modal
        if (topAddButton && addItemModal) {
            topAddButton.addEventListener('click', function () {
                if (addItemForm) addItemForm.reset();
                addItemModal.classList.remove('hidden');
                addItemModal.setAttribute('aria-hidden', 'false');
                if (newItemName) newItemName.focus();
            });
        }

        if (cancelAddItem && addItemModal) {
            cancelAddItem.addEventListener('click', function () {
                addItemModal.classList.add('hidden');
                addItemModal.setAttribute('aria-hidden', 'true');
            });
        }

        if (addItemForm) {
            addItemForm.addEventListener('submit', function (e) {
                e.preventDefault();
                const name = newItemName.value.trim();
                const code = newItemCode.value.trim();
                const price = Number(newItemPrice.value);
                const qty = Number(newItemQty.value) || 1;

                if (!name || price <= 0) {
                    showKasirToast('Nama barang dan harga harus diisi dengan benar.', true);
                    return;
                }

                addItemToCart({
                    nama_barang: name,
                    kode_barang: code,
                    harga: price,
                    jumlah: qty
                });

                addItemModal.classList.add('hidden');
                addItemModal.setAttribute('aria-hidden', 'true');
                addItemForm.reset();
                showKasirToast(`✅ Berhasil menambahkan ${qty}x '${name}' ke keranjang!`);
            });
        }

        // Payment Calculation & Quick Cash
        function calculateGrandTotal() {
            return cartItems.reduce((acc, item) => acc + (item.harga * item.jumlah), 0);
        }

        function updateChangeAmount() {
            if (!changeAmountEl || !receivedAmountInput) return;
            const total = calculateGrandTotal();
            const received = parseCurrencyInput(receivedAmountInput.value);
            const change = received - total;

            if (received === 0 && total === 0) {
                changeAmountEl.textContent = 'Rp 0';
                changeAmountEl.style.background = '#eaf5ff';
                changeAmountEl.style.color = '#0d53a8';
            } else if (change < 0) {
                changeAmountEl.textContent = `Kurang ${formatRupiah(Math.abs(change))}`;
                changeAmountEl.style.background = '#ffeef0';
                changeAmountEl.style.color = '#b52b2b';
            } else {
                changeAmountEl.textContent = formatRupiah(change);
                changeAmountEl.style.background = '#e6ffec';
                changeAmountEl.style.color = '#0b7a3b';
            }
        }

        if (receivedAmountInput) {
            receivedAmountInput.addEventListener('input', function () {
                const cleanValue = parseCurrencyInput(this.value);
                this.value = cleanValue > 0 ? cleanValue.toLocaleString('id-ID') : '';
                updateChangeAmount();
            });
        }

        quickCashButtons.forEach(btn => {
            btn.addEventListener('click', function () {
                const preset = this.dataset.preset;
                const total = calculateGrandTotal();

                if (preset === 'pas') {
                    receivedAmountInput.value = total > 0 ? total.toLocaleString('id-ID') : '';
                } else {
                    const val = Number(preset);
                    receivedAmountInput.value = val.toLocaleString('id-ID');
                }
                updateChangeAmount();
            });
        });

        // =====================================================================
        // PAYMENT METHOD TOGGLE & QRIS WORKFLOW
        // =====================================================================
        paymentButtons.forEach(btn => {
            btn.addEventListener('click', function () {
                paymentButtons.forEach(b => b.classList.remove('active'));
                this.classList.add('active');
                const method = this.dataset.method;
                selectedPaymentMethod = method;

                if (method.includes('QRIS') || method.includes('Non-Tunai')) {
                    // Hide Cash Fields (Uang Diterima & Kembalian)
                    if (cashPaymentFields) cashPaymentFields.classList.add('hidden');
                    if (qrisActiveBanner) qrisActiveBanner.classList.remove('hidden');

                    // Directly Open QRIS Modal if cart has items
                    const total = calculateGrandTotal();
                    if (total > 0) {
                        openQrisModal();
                    } else {
                        showKasirToast('Pilih barang terlebih dahulu sebelum membuka QRIS.');
                    }
                } else {
                    // Re-show Cash Fields
                    if (cashPaymentFields) cashPaymentFields.classList.remove('hidden');
                    if (qrisActiveBanner) qrisActiveBanner.classList.add('hidden');
                    updateChangeAmount();
                    showKasirToast('Metode pembayaran Tunai aktif.');
                }
            });
        });

        function openQrisModal() {
            const total = calculateGrandTotal();
            if (total <= 0) {
                showKasirToast('Keranjang masih kosong. Tambahkan barang terlebih dahulu.', true);
                return;
            }
            if (qrisModalTotalVal) qrisModalTotalVal.textContent = formatRupiah(total);
            if (qrisModal) {
                qrisModal.classList.remove('hidden');
                qrisModal.setAttribute('aria-hidden', 'false');
            }
        }

        function closeQrisModalDialog() {
            if (qrisModal) {
                qrisModal.classList.add('hidden');
                qrisModal.setAttribute('aria-hidden', 'true');
            }
        }

        if (btnReopenQris) {
            btnReopenQris.addEventListener('click', openQrisModal);
        }

        if (closeQrisModal) closeQrisModal.addEventListener('click', closeQrisModalDialog);
        if (cancelQrisModal) cancelQrisModal.addEventListener('click', closeQrisModalDialog);

        // QRIS Confirmation (Lunas)
        if (btnConfirmQrisPaid) {
            btnConfirmQrisPaid.addEventListener('click', async function () {
                const total = calculateGrandTotal();
                if (total <= 0 || cartItems.length === 0) {
                    showKasirToast('Daftar belanja masih kosong.', true);
                    closeQrisModalDialog();
                    return;
                }

                btnConfirmQrisPaid.disabled = true;
                btnConfirmQrisPaid.textContent = 'Memproses...';

                const payload = {
                    total_harga: total,
                    metode_pembayaran: 'Non-tunai',
                    bayar: total,
                    kembalian: 0,
                    items: cartItems.map(it => ({
                        id_barang: it.id_barang,
                        nama_barang: it.nama_barang,
                        kode_barang: it.kode_barang,
                        harga: it.harga,
                        jumlah: it.jumlah,
                        subtotal: it.harga * it.jumlah
                    }))
                };

                try {
                    const response = await fetch('/api/transaksi', {
                        method: 'POST',
                        headers: { 'Content-Type': 'application/json' },
                        body: JSON.stringify(payload)
                    });

                    const res = await response.json();
                    if (!response.ok) {
                        showInfoModal(res.error || 'Gagal memproses pembayaran QRIS.');
                    } else {
                        closeQrisModalDialog();
                        showReceiptModal(res, payload);
                    }
                } catch (e) {
                    showInfoModal('Terjadi kesalahan jaringan saat memproses transaksi QRIS.');
                } finally {
                    btnConfirmQrisPaid.disabled = false;
                    btnConfirmQrisPaid.innerHTML = `
                        <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">
                            <polyline points="20 6 9 17 4 12"></polyline>
                        </svg>
                        Konfirmasi Pembayaran (Lunas)
                    `;
                }
            });
        }

        // Finish Transaction & Receipt Modal (for Cash or manual trigger)
        if (finishButton) {
            finishButton.addEventListener('click', async function () {
                if (cartItems.length === 0) {
                    showKasirToast('Daftar belanja masih kosong.', true);
                    return;
                }

                const total = calculateGrandTotal();
                const isQris = selectedPaymentMethod.includes('QRIS') || selectedPaymentMethod.includes('Non-Tunai');

                if (isQris) {
                    openQrisModal();
                    return;
                }

                // Cash processing
                const received = parseCurrencyInput(receivedAmountInput.value);
                const kembalian = received - total;

                if (received <= 0) {
                    showKasirToast('Masukkan jumlah uang diterima sebelum memproses.', true);
                    if (receivedAmountInput) receivedAmountInput.focus();
                    return;
                }

                if (kembalian < 0) {
                    showKasirToast(`Uang diterima kurang sebesar ${formatRupiah(Math.abs(kembalian))}.`, true);
                    if (receivedAmountInput) receivedAmountInput.focus();
                    return;
                }

                const payload = {
                    total_harga: total,
                    metode_pembayaran: 'Tunai',
                    bayar: received,
                    kembalian: kembalian,
                    items: cartItems.map(it => ({
                        id_barang: it.id_barang,
                        nama_barang: it.nama_barang,
                        kode_barang: it.kode_barang,
                        harga: it.harga,
                        jumlah: it.jumlah,
                        subtotal: it.harga * it.jumlah
                    }))
                };

                finishButton.disabled = true;
                finishButton.textContent = 'Menyimpan...';

                try {
                    const response = await fetch('/api/transaksi', {
                        method: 'POST',
                        headers: { 'Content-Type': 'application/json' },
                        body: JSON.stringify(payload)
                    });

                    const res = await response.json();
                    if (!response.ok) {
                        showInfoModal(res.error || 'Gagal memproses transaksi.');
                    } else {
                        showReceiptModal(res, payload);
                    }
                } catch (err) {
                    showInfoModal('Terjadi kesalahan jaringan saat menyimpan transaksi.');
                } finally {
                    finishButton.disabled = false;
                    finishButton.innerHTML = `
                        <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">
                            <polyline points="20 6 9 17 4 12"></polyline>
                        </svg>
                        Selesaikan & Simpan
                    `;
                }
            });
        }

        function showReceiptModal(apiResponse, payload) {
            if (!receiptModal) return;

            const trxIdEl = document.getElementById('receipt-trx-id');
            const datetimeEl = document.getElementById('receipt-datetime');
            const totalEl = document.getElementById('receipt-total');
            const methodEl = document.getElementById('receipt-method');
            const paidEl = document.getElementById('receipt-paid');
            const changeEl = document.getElementById('receipt-change');
            const itemsListEl = document.getElementById('receipt-items-list');

            const now = new Date();
            const dateStr = now.toLocaleDateString('id-ID', { day: '2-digit', month: 'short', year: 'numeric' }) + ', ' +
                            now.toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' });

            if (trxIdEl) trxIdEl.textContent = `No: #${apiResponse.id_transaksi || '0000'}`;
            if (datetimeEl) datetimeEl.textContent = dateStr;
            if (totalEl) totalEl.textContent = formatRupiah(payload.total_harga);
            if (methodEl) methodEl.textContent = payload.metode_pembayaran;
            if (paidEl) paidEl.textContent = formatRupiah(payload.bayar);
            if (changeEl) changeEl.textContent = formatRupiah(payload.kembalian);

            if (itemsListEl) {
                itemsListEl.innerHTML = payload.items.map(it => `
                    <div class="receipt-item-row">
                        <div class="receipt-item-name">${escapeHtml(it.nama_barang)}</div>
                        <div class="receipt-item-calc">
                            <span>${it.jumlah} x ${formatRupiah(it.harga)}</span>
                            <span class="receipt-item-subtotal">${formatRupiah(it.subtotal)}</span>
                        </div>
                    </div>
                `).join('');
            }

            receiptModal.classList.remove('hidden');
            receiptModal.setAttribute('aria-hidden', 'false');
        }

        if (modalPrintReceiptBtn) {
            modalPrintReceiptBtn.addEventListener('click', function () {
                window.print();
            });
        }

        if (modalNewTrxBtn) {
            modalNewTrxBtn.addEventListener('click', function () {
                receiptModal.classList.add('hidden');
                receiptModal.setAttribute('aria-hidden', 'true');
                cartItems = [];
                if (receivedAmountInput) receivedAmountInput.value = '';
                updateCartUI();
                if (searchInput) searchInput.focus();
            });
        }
    }



    // =========================================================================
    // 3. MODUL MANAJEMEN STOK INVENTARIS (/stok)
    // =========================================================================
    const isStokPage = document.body.classList.contains('page-stok') || document.getElementById('stok-table-body');

    if (isStokPage) {
        const stokTableBody = document.getElementById('stok-table-body');
        const stokSearchInput = document.getElementById('stok-search-input');
        const filterPills = document.querySelectorAll('.filter-pill');
        const btnOpenAddProduct = document.getElementById('btn-open-add-product');
        const btnRefreshStok = document.getElementById('btn-refresh-stok');
        const stokCountBadge = document.getElementById('stok-count-badge');
        const statTotalItems = document.getElementById('stat-total-items');
        const statLowStock = document.getElementById('stat-low-stock');

        // Product Modal Form
        const productModal = document.getElementById('product-modal');
        const closeProductModal = document.getElementById('close-product-modal');
        const cancelProductModal = document.getElementById('cancel-product-modal');
        const productForm = document.getElementById('product-form');
        const productModalTitle = document.getElementById('product-modal-title');
        const productIdInput = document.getElementById('product-id');
        const prodNameInput = document.getElementById('prod-name');
        const prodCodeInput = document.getElementById('prod-code');
        const prodPriceInput = document.getElementById('prod-price');
        const prodStockInput = document.getElementById('prod-stock');
        const prodMinStockInput = document.getElementById('prod-min-stock');

        // Quick Restock Modal
        const quickRestockModal = document.getElementById('quick-restock-modal');
        const closeRestockModal = document.getElementById('close-restock-modal');
        const cancelRestockModal = document.getElementById('cancel-restock-modal');
        const restockItemName = document.getElementById('restock-item-name');
        const restockCurrentStock = document.getElementById('restock-current-stock');
        const restockQtyInput = document.getElementById('restock-qty-input');
        const confirmRestockBtn = document.getElementById('confirm-restock-btn');

        let allProducts = [];
        let activeFilter = 'all';
        let currentRestockId = null;

        // Check URL query parameters (e.g. ?filter=menipis or ?restock=123)
        const urlParams = new URLSearchParams(window.location.search);
        const filterParam = urlParams.get('filter');
        const restockParam = urlParams.get('restock');

        if (filterParam) {
            activeFilter = filterParam;
            filterPills.forEach(p => {
                p.classList.toggle('active', p.dataset.filter === filterParam);
            });
        }

        async function loadInventoryData() {
            if (!stokTableBody) return;
            stokTableBody.innerHTML = `
                <tr id="stok-loading-row">
                    <td colspan="7" class="muted" style="text-align:center;padding:48px 16px;">
                        <div style="font-size:2rem;margin-bottom:8px">⏳</div>
                        <div>Memuat data barang dari database...</div>
                    </td>
                </tr>
            `;

            try {
                const response = await fetch('/api/barang');
                if (!response.ok) throw new Error('Gagal mengambil data barang');
                allProducts = await response.json();
                updateInventoryStats();
                filterAndRenderTable();

                // Auto-open restock modal if ?restock=ID is in URL
                if (restockParam && allProducts.length > 0) {
                    const targetId = Number(restockParam);
                    const prod = allProducts.find(p => p.id_barang === targetId);
                    if (prod && quickRestockModal) {
                        currentRestockId = prod.id_barang;
                        if (restockItemName) restockItemName.textContent = prod.nama_barang;
                        if (restockCurrentStock) restockCurrentStock.textContent = `Stok saat ini: ${prod.stok} pcs`;
                        if (restockQtyInput) {
                            restockQtyInput.value = 10;
                            setTimeout(() => restockQtyInput.focus(), 150);
                        }
                        quickRestockModal.classList.remove('hidden');
                        quickRestockModal.setAttribute('aria-hidden', 'false');
                    }
                }
            } catch (err) {
                stokTableBody.innerHTML = `
                    <tr>
                        <td colspan="7" style="text-align:center;padding:40px;color:#b52b2b;">
                            ⚠️ Gagal memuat data inventaris: ${escapeHtml(err.message)}
                        </td>
                    </tr>
                `;
            }
        }


        function updateInventoryStats() {
            const total = allProducts.length;
            const lowStock = allProducts.filter(p => p.stok <= (p.stok_minimum || 5)).length;

            if (statTotalItems) statTotalItems.textContent = total;
            if (statLowStock) statLowStock.textContent = lowStock;
            if (stokCountBadge) stokCountBadge.textContent = `${total} Produk`;
        }

        function filterAndRenderTable() {
            const query = (stokSearchInput ? stokSearchInput.value : '').toLowerCase().trim();

            const filtered = allProducts.filter(item => {
                const matchSearch = item.nama_barang.toLowerCase().includes(query) || 
                                    item.kode_barang.toLowerCase().includes(query);
                if (!matchSearch) return false;

                const minStock = item.stok_minimum || 5;
                if (activeFilter === 'aman') return item.stok > minStock;
                if (activeFilter === 'menipis') return item.stok > 0 && item.stok <= minStock;
                if (activeFilter === 'habis') return item.stok <= 0;
                return true;
            });

            renderInventoryTable(filtered);
        }

        function renderInventoryTable(items) {
            if (!stokTableBody) return;

            if (!items || items.length === 0) {
                stokTableBody.innerHTML = `
                    <tr>
                        <td colspan="7" class="muted" style="text-align:center;padding:48px 16px;">
                            <div style="font-size:2.2rem;margin-bottom:8px">📦</div>
                            <div style="font-weight:700;color:#1e3f66">Tidak ada produk yang ditemukan</div>
                            <div style="font-size:0.9rem;margin-top:4px">Coba ubah kata kunci pencarian atau tambah barang baru.</div>
                        </td>
                    </tr>
                `;
                return;
            }

            stokTableBody.innerHTML = items.map(item => {
                const minStock = item.stok_minimum || 5;
                let statusBadge = '';

                if (item.stok <= 0) {
                    statusBadge = '<span class="status-pill cancelled">Habis</span>';
                } else if (item.stok <= minStock) {
                    statusBadge = `<span class="status-pill warning">Menipis (${item.stok})</span>`;
                } else {
                    statusBadge = '<span class="status-pill completed">Aman</span>';
                }

                return `
                    <tr>
                        <td><span class="code-badge">${escapeHtml(item.kode_barang)}</span></td>
                        <td class="font-bold font-dark">${escapeHtml(item.nama_barang)}</td>
                        <td>${formatRupiah(item.harga)}</td>
                        <td>
                            <span class="stock-qty-val font-bold ${item.stok <= minStock ? 'text-danger' : ''}">${item.stok}</span>
                        </td>
                        <td class="muted">${minStock}</td>
                        <td>${statusBadge}</td>
                        <td style="text-align:center">
                            <div class="row-actions-group">
                                <button type="button" class="icon-button btn-restock-row" data-id="${item.id_barang}" title="Tambah Stok (+)" aria-label="Restock">
                                    <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">
                                        <path d="M12 5v14M5 12h14"></path>
                                    </svg>
                                </button>
                                <button type="button" class="icon-button btn-edit-product" data-id="${item.id_barang}" title="Edit Produk">
                                    <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                                        <path d="M12 20h9"></path>
                                        <path d="M16.5 3.5a2.121 2.121 0 0 1 3 3L7 19l-4 1 1-4L16.5 3.5z"></path>
                                    </svg>
                                </button>
                                <button type="button" class="icon-button btn-delete-product" data-id="${item.id_barang}" title="Hapus Produk">
                                    <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                                        <polyline points="3 6 5 6 21 6"></polyline>
                                        <path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"></path>
                                    </svg>
                                </button>
                            </div>
                        </td>
                    </tr>
                `;
            }).join('');

            attachInventoryRowEvents();
        }

        function attachInventoryRowEvents() {
            // Edit Product
            document.querySelectorAll('.btn-edit-product').forEach(btn => {
                btn.addEventListener('click', function () {
                    const id = Number(this.dataset.id);
                    const prod = allProducts.find(p => p.id_barang === id);
                    if (!prod) return;

                    productIdInput.value = prod.id_barang;
                    prodNameInput.value = prod.nama_barang;
                    prodCodeInput.value = prod.kode_barang;
                    prodPriceInput.value = prod.harga;
                    prodStockInput.value = prod.stok;
                    prodMinStockInput.value = prod.stok_minimum || 5;

                    productModalTitle.textContent = 'Edit Data Barang';
                    productModal.classList.remove('hidden');
                    productModal.setAttribute('aria-hidden', 'false');
                    prodNameInput.focus();
                });
            });

            // Quick Restock
            document.querySelectorAll('.btn-restock-row').forEach(btn => {
                btn.addEventListener('click', function () {
                    const id = Number(this.dataset.id);
                    const prod = allProducts.find(p => p.id_barang === id);
                    if (!prod) return;

                    currentRestockId = id;
                    restockItemName.textContent = prod.nama_barang;
                    restockCurrentStock.textContent = `Stok saat ini: ${prod.stok} pcs (Batas Min: ${prod.stok_minimum || 5})`;
                    restockQtyInput.value = 10;

                    quickRestockModal.classList.remove('hidden');
                    quickRestockModal.setAttribute('aria-hidden', 'false');
                    restockQtyInput.focus();
                });
            });

            // Delete Product
            document.querySelectorAll('.btn-delete-product').forEach(btn => {
                btn.addEventListener('click', function () {
                    const id = Number(this.dataset.id);
                    const prod = allProducts.find(p => p.id_barang === id);
                    const name = prod ? prod.nama_barang : `ID #${id}`;

                    showConfirmModal(`Yakin ingin menghapus produk "${name}" dari inventaris?`, async function () {
                        try {
                            const res = await fetch(`/api/barang/${id}`, { method: 'DELETE' });
                            const data = await res.json();
                            if (!res.ok) {
                                showInfoModal(data.error || 'Gagal menghapus barang.');
                            } else {
                                showInfoModal('Barang berhasil dihapus.');
                                loadInventoryData();
                            }
                        } catch (e) {
                            showInfoModal('Terjadi kesalahan saat menghapus barang.');
                        }
                    });
                });
            });
        }

        // Toolbar Events
        if (stokSearchInput) {
            stokSearchInput.addEventListener('input', filterAndRenderTable);
        }

        filterPills.forEach(pill => {
            pill.addEventListener('click', function () {
                filterPills.forEach(p => p.classList.remove('active'));
                this.classList.add('active');
                activeFilter = this.dataset.filter;
                filterAndRenderTable();
            });
        });

        if (btnRefreshStok) {
            btnRefreshStok.addEventListener('click', loadInventoryData);
        }

        // Add Product Form
        if (btnOpenAddProduct && productModal) {
            btnOpenAddProduct.addEventListener('click', function () {
                productForm.reset();
                productIdInput.value = '';
                prodMinStockInput.value = 5;
                productModalTitle.textContent = 'Tambah Barang Baru';
                productModal.classList.remove('hidden');
                productModal.setAttribute('aria-hidden', 'false');
                prodNameInput.focus();
            });
        }

        function closeProdModal() {
            if (productModal) {
                productModal.classList.add('hidden');
                productModal.setAttribute('aria-hidden', 'true');
            }
        }

        // Generate Random Barcode
        const btnGenerateBarcode = document.getElementById('btn-generate-barcode');
        if (btnGenerateBarcode && prodCodeInput) {
            btnGenerateBarcode.addEventListener('click', function () {
                const randomNum = Math.floor(100000 + Math.random() * 900000);
                prodCodeInput.value = `BRG-${randomNum}`;
            });
        }

        if (closeProductModal) closeProductModal.addEventListener('click', closeProdModal);
        if (cancelProductModal) cancelProductModal.addEventListener('click', closeProdModal);

        if (productForm) {
            productForm.addEventListener('submit', async function (e) {
                e.preventDefault();
                const id = productIdInput.value;
                const payload = {
                    nama_barang: prodNameInput.value.trim(),
                    kode_barang: prodCodeInput.value.trim(),
                    harga: Number(prodPriceInput.value),
                    stok: Number(prodStockInput.value),
                    stok_minimum: Number(prodMinStockInput.value) || 5
                };

                const method = id ? 'PUT' : 'POST';
                const url = id ? `/api/barang/${id}` : '/api/barang';

                try {
                    const res = await fetch(url, {
                        method: method,
                        headers: { 'Content-Type': 'application/json' },
                        body: JSON.stringify(payload)
                    });
                    const data = await res.json();
                    if (!res.ok) {
                        showInfoModal(data.error || data.message || 'Gagal menyimpan produk.');
                    } else {
                        closeProdModal();
                        showInfoModal(data.message || 'Data produk berhasil disimpan!');
                        loadInventoryData();
                    }
                } catch (e) {
                    showInfoModal('Terjadi kesalahan jaringan.');
                }
            });
        }

        // Quick Restock Confirm
        function closeRestockDialog() {
            if (quickRestockModal) {
                quickRestockModal.classList.add('hidden');
                quickRestockModal.setAttribute('aria-hidden', 'true');
            }
            currentRestockId = null;
        }

        if (closeRestockModal) closeRestockModal.addEventListener('click', closeRestockDialog);
        if (cancelRestockModal) cancelRestockModal.addEventListener('click', closeRestockDialog);

        if (confirmRestockBtn) {
            confirmRestockBtn.addEventListener('click', async function () {
                if (!currentRestockId) return;
                const qty = Number(restockQtyInput.value);
                if (qty <= 0) {
                    showInfoModal('Jumlah restock harus lebih dari 0.');
                    return;
                }

                try {
                    const res = await fetch(`/api/barang/${currentRestockId}/restock`, {
                        method: 'POST',
                        headers: { 'Content-Type': 'application/json' },
                        body: JSON.stringify({ jumlah: qty })
                    });
                    const data = await res.json();
                    if (!res.ok) {
                        showInfoModal(data.error || 'Gagal menambah stok.');
                    } else {
                        closeRestockDialog();
                        showInfoModal(data.message || 'Stok berhasil ditambahkan!');
                        loadInventoryData();
                    }
                } catch (e) {
                    showInfoModal('Terjadi kesalahan jaringan saat restock.');
                }
            });
        }

        // Initial Load
        loadInventoryData();
    }


    // =========================================================================
    // 4. MODUL RIWAYAT TRANSAKSI (/riwayat)
    // =========================================================================
    const historySearch = document.getElementById('history-search');
    const historyRows = document.querySelectorAll('.table-panel tbody tr');

    if (historySearch) {
        historySearch.addEventListener('input', function () {
            const query = historySearch.value.toLowerCase().trim();
            historyRows.forEach(function (row) {
                const rowText = row.textContent.toLowerCase();
                row.style.display = rowText.includes(query) ? '' : 'none';
            });
        });
    }

    const deleteTransactionButtons = document.querySelectorAll('.delete-transaction-button');
    deleteTransactionButtons.forEach(function (button) {
        button.addEventListener('click', function () {
            const trxId = button.dataset.id;
            if (!trxId) return;

            showConfirmModal(`Apakah Anda yakin ingin menghapus transaksi #${trxId}?`, async function () {
                button.disabled = true;
                try {
                    const response = await fetch('/api/transaksi/' + trxId, {
                        method: 'DELETE',
                        headers: { 'Content-Type': 'application/json' }
                    });
                    const result = await response.json();
                    if (!response.ok) {
                        showInfoModal(result.error || 'Gagal menghapus transaksi.');
                        return;
                    }

                    const row = button.closest('tr');
                    if (row) row.remove();
                    showInfoModal(result.message || 'Transaksi berhasil dihapus.');
                } catch (error) {
                    showInfoModal('Terjadi kesalahan saat menghapus transaksi.');
                } finally {
                    button.disabled = false;
                }
            });
        });
    });

    // =========================================================================
    // 5. MODUL PENGGUNA AKTIF & SUPER ADMIN (/pengguna)
    // =========================================================================
    const userSearchInput = document.getElementById('user-search-input');
    const userRows = document.querySelectorAll('.users-table tbody .user-row');
    const userRoleModal = document.getElementById('user-role-modal');
    const modalRoleUsername = document.getElementById('modal-role-username');
    const editUserIdInput = document.getElementById('edit-user-id');
    const selectNewRole = document.getElementById('select-new-role');
    const closeRoleModal = document.getElementById('close-role-modal');
    const cancelRoleModal = document.getElementById('cancel-role-modal');
    const formChangeRole = document.getElementById('form-change-role');

    if (userSearchInput) {
        userSearchInput.addEventListener('input', function () {
            const query = this.value.toLowerCase().trim();
            userRows.forEach(row => {
                const text = row.textContent.toLowerCase();
                row.style.display = text.includes(query) ? '' : 'none';
            });
        });
    }

    function closeRoleDialog() {
        if (userRoleModal) {
            userRoleModal.classList.add('hidden');
            userRoleModal.setAttribute('aria-hidden', 'true');
        }
    }

    if (closeRoleModal) closeRoleModal.addEventListener('click', closeRoleDialog);
    if (cancelRoleModal) cancelRoleModal.addEventListener('click', closeRoleDialog);

    document.querySelectorAll('.btn-change-role').forEach(btn => {
        btn.addEventListener('click', function () {
            const userId = this.dataset.id;
            const username = this.dataset.username;
            const currentRole = this.dataset.role || 'kasir';

            if (editUserIdInput) editUserIdInput.value = userId;
            if (modalRoleUsername) modalRoleUsername.textContent = `Pengguna: ${username} (ID #${userId})`;
            if (selectNewRole) selectNewRole.value = currentRole;

            if (userRoleModal) {
                userRoleModal.classList.remove('hidden');
                userRoleModal.setAttribute('aria-hidden', 'false');
            }
        });
    });

    if (formChangeRole) {
        formChangeRole.addEventListener('submit', async function (e) {
            e.preventDefault();
            const userId = editUserIdInput ? editUserIdInput.value : null;
            const newRole = selectNewRole ? selectNewRole.value : 'kasir';
            if (!userId) return;

            try {
                const res = await fetch(`/api/users/${userId}/role`, {
                    method: 'PUT',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ role: newRole })
                });
                const data = await res.json();
                if (!res.ok) {
                    showInfoModal(data.error || 'Gagal mengubah peran pengguna.');
                } else {
                    closeRoleDialog();
                    showInfoModal(data.message || 'Peran pengguna berhasil diperbarui!');
                    setTimeout(() => window.location.reload(), 1000);
                }
            } catch (err) {
                showInfoModal('Terjadi kesalahan koneksi saat mengubah peran.');
            }
        });
    }

    document.querySelectorAll('.btn-delete-user').forEach(btn => {
        btn.addEventListener('click', function () {
            const userId = this.dataset.id;
            const username = this.dataset.username;
            if (!userId) return;

            showConfirmModal(`Yakin ingin menghapus akun pengguna "${username}" dari sistem?`, async function () {
                try {
                    const res = await fetch(`/api/users/${userId}`, {
                        method: 'DELETE',
                        headers: { 'Content-Type': 'application/json' }
                    });
                    const data = await res.json();
                    if (!res.ok) {
                        showInfoModal(data.error || 'Gagal menghapus pengguna.');
                    } else {
                        const row = btn.closest('tr');
                        if (row) row.remove();
                        showInfoModal(data.message || 'Pengguna berhasil dihapus.');
                    }
                } catch (err) {
                    showInfoModal('Terjadi kesalahan saat menghapus pengguna.');
                }
            });
        });
    });

    // Helper: HTML entity escaping
    function escapeHtml(string) {
        if (!string) return '';
        return String(string)
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;')
            .replace(/'/g, '&#039;');
    }
});

