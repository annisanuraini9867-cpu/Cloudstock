function togglePassword() {
    const passwordInput = document.getElementById('password');
    if (!passwordInput) return;

    const type = passwordInput.getAttribute('type') === 'password' ? 'text' : 'password';
    passwordInput.setAttribute('type', type);
}

document.addEventListener('DOMContentLoaded', function () {
    const addItemBtn = document.getElementById('add-item');
    const topAddButton = document.getElementById('top-add-item');
    const addItemModal = document.getElementById('add-item-modal');
    const cancelAddItem = document.getElementById('cancel-add-item');
    const addItemForm = document.getElementById('add-item-form');
    const newItemName = document.getElementById('new-item-name');
    const newItemCode = document.getElementById('new-item-code');
    const newItemPrice = document.getElementById('new-item-price');
    const newItemQty = document.getElementById('new-item-qty');
    const totalAmount = document.getElementById('total-amount');
    const receivedAmountInput = document.getElementById('received-amount');
    const changeAmount = document.getElementById('change-amount');
    const paymentButtons = document.querySelectorAll('.payment-method-button');
    const finishButton = document.getElementById('finish-transaction');
    const printButton = document.getElementById('print-receipt');
    const actionMessage = document.getElementById('kasir-action-message');
    const cartBody = document.getElementById('cart-table-body');
    const emptyCartRow = document.getElementById('empty-cart-row');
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
            if (typeof onConfirm === 'function') {
                onConfirm();
            }
        }

        function cancelHandler() {
            closeModal();
            if (typeof onCancel === 'function') {
                onCancel();
            }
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
            confirmText: 'Ya',
            cancelText: 'Batal',
            onConfirm: onConfirm,
            onCancel: onCancel
        });
    }

    function updateKasirMessage(text) {
        if (actionMessage) {
            actionMessage.textContent = text;
            actionMessage.style.display = 'block';
            setTimeout(function () {
                actionMessage.style.display = 'none';
            }, 3000);
        }
    }

    function formatRupiah(value) {
        const amount = Number(value) || 0;
        const isNegative = amount < 0;
        const absolute = Math.abs(amount);
        const formatted = absolute.toFixed(2).replace(/\B(?=(\d{3})+(?!\d))/g, '.');
        return (isNegative ? '-Rp ' : 'Rp ') + formatted.replace('.', ',');
    }

    function recalculateTotal() {
        let total = 0;
        const rows = cartBody.querySelectorAll('tr');
        rows.forEach(function (row) {
            if (!row.dataset.subtotal) return;
            total += Number(row.dataset.subtotal);
        });
        totalAmount.textContent = formatRupiah(total);
        updateChangeAmount();
    }

    function parseCurrencyInput(value) {
        const normalized = value.toString().trim().replace(/\./g, '').replace(',', '.').replace(/[^0-9.-]/g, '');
        return Number(normalized) || 0;
    }

    function updateChangeAmount() {
        if (!changeAmount || !receivedAmountInput) return;
        const total = parseCurrencyInput(totalAmount.textContent);
        const received = parseCurrencyInput(receivedAmountInput.value);
        const change = received - total;
        changeAmount.textContent = formatRupiah(change);
    }

    function removeEmptyCartMessage() {
        const emptyRow = document.getElementById('empty-cart-row');
        if (emptyRow) {
            emptyRow.remove();
        }
    }

    let editingRow = null;

    function addItemToCart(item) {
        removeEmptyCartMessage();
        const row = document.createElement('tr');
        row.dataset.subtotal = item.price * item.qty;
        row.innerHTML = `
            <td>${item.name}<br><small class="muted">${item.code}</small></td>
            <td>${formatRupiah(item.price)}</td>
            <td>${item.qty}</td>
            <td>${formatRupiah(item.price * item.qty)}</td>
            <td class="cart-row-actions">
                <button type="button" class="icon-button edit-item-button" title="Edit"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 20h4l10-10-4-4L4 16v4z" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/><path d="M13.5 6.5l4 4" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg></button>
                <button type="button" class="icon-button delete-item-button" title="Hapus"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 6h18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/><path d="M8 6v14c0 1.1.9 2 2 2h4c1.1 0 2-.9 2-2V6" fill="none" stroke="currentColor" stroke-width="2"/><path d="M10 11v6" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/><path d="M14 11v6" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/><path d="M9 6V4h6v2" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg></button>
            </td>
        `;
        cartBody.appendChild(row);
        attachRowActions(row);
        recalculateTotal();
        updateKasirMessage('Barang baru berhasil ditambahkan ke daftar belanja.');
    }

    function attachRowActions(row) {
        const deleteButton = row.querySelector('.delete-item-button');
        const editButton = row.querySelector('.edit-item-button');

        if (deleteButton) {
            deleteButton.addEventListener('click', function () {
                showConfirmModal('Apakah Anda yakin ingin menghapus barang ini?', function () {
                    row.remove();
                    if (cartBody.querySelectorAll('tr').length === 0) {
                        insertEmptyCartMessage();
                    }
                    recalculateTotal();
                    updateKasirMessage('Barang berhasil dihapus dari daftar belanja.');
                });
            });
        }

        if (editButton) {
            editButton.addEventListener('click', function () {
                const cells = row.querySelectorAll('td');
                const nameText = cells[0].childNodes[0].textContent.trim();
                const codeText = cells[0].querySelector('small').textContent.trim();
                const priceValue = Number(cells[1].textContent.replace(/[Rp .]/g, ''));
                const qtyValue = Number(cells[2].textContent);

                newItemName.value = nameText;
                newItemCode.value = codeText;
                newItemPrice.value = priceValue;
                newItemQty.value = qtyValue;
                editingRow = row;
                openAddItemModal();
                const modalTitle = document.getElementById('add-item-title');
                const submitButton = addItemForm.querySelector('button[type="submit"]');
                if (modalTitle) {
                    modalTitle.textContent = 'Edit Barang';
                }
                if (submitButton) {
                    submitButton.textContent = 'Simpan Perubahan';
                }
            });
        }
    }

    function insertEmptyCartMessage() {
        const emptyRow = document.createElement('tr');
        emptyRow.id = 'empty-cart-row';
        emptyRow.innerHTML = `
            <td colspan="5" class="muted" style="text-align:center;padding:40px 0;">Belum ada barang di daftar belanja. Tambahkan barang untuk memulai transaksi.</td>
        `;
        cartBody.appendChild(emptyRow);
    }

    function resetEditState() {
        editingRow = null;
        const modalTitle = document.getElementById('add-item-title');
        const submitButton = addItemForm.querySelector('button[type="submit"]');
        if (modalTitle) {
            modalTitle.textContent = 'Tambah Barang Baru';
        }
        if (submitButton) {
            submitButton.textContent = 'Tambah ke Daftar';
        }
    }

    function openAddItemModal() {
        if (addItemModal) {
            addItemModal.classList.remove('hidden');
            addItemModal.setAttribute('aria-hidden', 'false');
            newItemName.focus();
        }
    }

    function closeAddItemModal() {
        if (addItemModal) {
            addItemModal.classList.add('hidden');
            addItemModal.setAttribute('aria-hidden', 'true');
        }
        if (addItemForm) {
            addItemForm.reset();
        }
        resetEditState();
    }

    if (addItemBtn) {
        addItemBtn.addEventListener('click', function () {
            openAddItemModal();
        });
    }

    if (topAddButton) {
        topAddButton.addEventListener('click', function () {
            openAddItemModal();
        });
    }

    if (cancelAddItem) {
        cancelAddItem.addEventListener('click', function () {
            closeAddItemModal();
        });
    }

    if (addItemForm) {
        addItemForm.addEventListener('submit', function (event) {
            event.preventDefault();
            const name = newItemName.value.trim();
            const code = newItemCode.value.trim();
            const price = Number(newItemPrice.value);
            const qty = Number(newItemQty.value);

            if (!name || !code || price <= 0 || qty <= 0) {
                updateKasirMessage('Isi semua data barang dengan benar.');
                return;
            }

            if (editingRow) {
                editingRow.dataset.subtotal = price * qty;
                const cells = editingRow.querySelectorAll('td');
                cells[0].innerHTML = `${name}<br><small class="muted">${code}</small>`;
                cells[1].textContent = formatRupiah(price);
                cells[2].textContent = qty;
                cells[3].textContent = formatRupiah(price * qty);
                recalculateTotal();
                updateKasirMessage('Perubahan barang berhasil disimpan.');
                editingRow = null;
            } else {
                addItemToCart({ name, code, price, qty });
            }
            closeAddItemModal();
            resetEditState();
        });
    }

    if (addItemModal) {
        addItemModal.addEventListener('click', function (event) {
            if (event.target === addItemModal) {
                closeAddItemModal();
            }
        });
    }

    if (receivedAmountInput) {
        receivedAmountInput.addEventListener('input', function () {
            const cleanValue = parseCurrencyInput(receivedAmountInput.value);
            receivedAmountInput.value = cleanValue.toString().replace(/\B(?=(\d{3})+(?!\d))/g, '.');
            updateChangeAmount();
        });
    }

    paymentButtons.forEach(function (button) {
        button.addEventListener('click', function () {
            paymentButtons.forEach(function (btn) {
                btn.classList.remove('active');
            });
            button.classList.add('active');
            const method = button.dataset.method;
            updateKasirMessage('Metode pembayaran diatur ke ' + method + '.');
        });
    });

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
        button.addEventListener('click', async function () {
                const trxId = button.dataset.id;
            if (!trxId) {
                return;
            }

            showConfirmModal('Apakah Anda yakin ingin menghapus transaksi #' + trxId + '?', async function () {
                button.disabled = true;

                try {
                    const response = await fetch('/api/transaksi/' + trxId, {
                        method: 'DELETE',
                        headers: {
                            'Content-Type': 'application/json'
                        }
                    });
                    const result = await response.json();
                    if (!response.ok) {
                        showInfoModal(result.error || 'Gagal menghapus transaksi.');
                        return;
                    }

                    const row = button.closest('tr');
                    if (row) {
                        row.remove();
                    }

                    showInfoModal(result.message || 'Transaksi berhasil dihapus.');
                } catch (error) {
                    showInfoModal('Terjadi kesalahan saat menghapus transaksi.');
                } finally {
                    button.disabled = false;
                }
            });
        });
    });

    function getSelectedPaymentMethod() {
        const activeButton = document.querySelector('.payment-method-button.active');
        return activeButton ? activeButton.dataset.method : 'Tunai';
    }

    function buildCartItems() {
        const rows = cartBody.querySelectorAll('tr');
        const items = [];

        rows.forEach(function (row) {
            if (!row.dataset.subtotal) return;
            const cells = row.querySelectorAll('td');
            const name = cells[0].childNodes[0].textContent.trim();
            const code = cells[0].querySelector('small') ? cells[0].querySelector('small').textContent.trim() : '';
            const price = parseCurrencyInput(cells[1].textContent);
            const qty = Number(cells[2].textContent);
            const subtotal = parseCurrencyInput(cells[3].textContent);

            items.push({
                nama_barang: name,
                kode_barang: code,
                harga: price,
                jumlah: qty,
                subtotal: subtotal
            });
        });

        return items;
    }

    async function submitTransaction() {
        const items = buildCartItems();
        if (!items.length) {
            updateKasirMessage('Tambahkan barang terlebih dahulu sebelum menyelesaikan transaksi.');
            return;
        }

        const total = parseCurrencyInput(totalAmount.textContent);
        const bayar = parseCurrencyInput(receivedAmountInput.value);
        const kembalian = bayar - total;

        if (bayar <= 0) {
            updateKasirMessage('Masukkan jumlah uang diterima sebelum memproses transaksi.');
            return;
        }

        if (kembalian < 0) {
            updateKasirMessage('Uang diterima kurang dari total pembayaran.');
            return;
        }

        const payload = {
            total_harga: total,
            metode_pembayaran: getSelectedPaymentMethod(),
            bayar: bayar,
            kembalian: kembalian,
            items: items
        };

        finishButton.disabled = true;
        finishButton.textContent = 'Menyimpan...';

        try {
            const response = await fetch('/api/transaksi', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json'
                },
                body: JSON.stringify(payload)
            });

            const result = await response.json();
            if (!response.ok) {
                updateKasirMessage(result.error || 'Transaksi gagal disimpan.');
            } else {
                updateKasirMessage('Transaksi berhasil disimpan.');
                showInfoModal('Transaksi berhasil disimpan.');
            }
        } catch (err) {
            updateKasirMessage('Terjadi kesalahan saat menyimpan transaksi.');
        } finally {
            finishButton.disabled = false;
            finishButton.textContent = 'Selesai';
        }
    }

    if (finishButton) {
        finishButton.addEventListener('click', function () {
            submitTransaction();
        });
    }

    if (printButton) {
        printButton.addEventListener('click', function () {
            window.print();
        });
    }
});
