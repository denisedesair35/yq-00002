const STORAGE_KEY = 'seat_bookings';

const statusMap = {
    active: { text: '进行中', class: 'status-active' },
    upcoming: { text: '即将开始', class: 'status-upcoming' },
    cancelled: { text: '已取消', class: 'status-cancelled' },
    completed: { text: '已结束', class: 'status-upcoming' }
};

document.addEventListener('DOMContentLoaded', function () {
    initTabs();
    initForm();
    initFilters();
    setDefaultTimes();
    renderToday();
    renderHistory();
    updateTodayDate();
});

function loadBookings() {
    const data = localStorage.getItem(STORAGE_KEY);
    return data ? JSON.parse(data) : [];
}

function saveBookings(bookings) {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(bookings));
}

function generateId() {
    return Date.now().toString(36) + Math.random().toString(36).substr(2, 5);
}

function formatDate(date) {
    const d = new Date(date);
    const year = d.getFullYear();
    const month = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
}

function formatDateTime(date) {
    const d = new Date(date);
    const year = d.getFullYear();
    const month = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    const hours = String(d.getHours()).padStart(2, '0');
    const minutes = String(d.getMinutes()).padStart(2, '0');
    return `${year}-${month}-${day} ${hours}:${minutes}`;
}

function toDateTimeLocal(date) {
    const d = new Date(date);
    const year = d.getFullYear();
    const month = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    const hours = String(d.getHours()).padStart(2, '0');
    const minutes = String(d.getMinutes()).padStart(2, '0');
    return `${year}-${month}-${day}T${hours}:${minutes}`;
}

function setDefaultTimes() {
    const now = new Date();
    now.setMinutes(now.getMinutes() - now.getTimezoneOffset());
    const startTimeInput = document.getElementById('startTime');
    const endTimeInput = document.getElementById('endTime');
    startTimeInput.min = toDateTimeLocal(new Date());
    startTimeInput.value = toDateTimeLocal(now);
    const endDefault = new Date(now.getTime() + 2 * 60 * 60 * 1000);
    endTimeInput.value = toDateTimeLocal(endDefault);
}

function updateTodayDate() {
    const today = formatDate(new Date());
    const weekDays = ['星期日', '星期一', '星期二', '星期三', '星期四', '星期五', '星期六'];
    const dayOfWeek = weekDays[new Date().getDay()];
    document.getElementById('todayDate').textContent = `${today} ${dayOfWeek}`;
}

function initTabs() {
    const navBtns = document.querySelectorAll('.nav-btn');
    const tabContents = document.querySelectorAll('.tab-content');

    navBtns.forEach(btn => {
        btn.addEventListener('click', function () {
            const tabId = this.dataset.tab;
            navBtns.forEach(b => b.classList.remove('active'));
            tabContents.forEach(c => c.classList.remove('active'));
            this.classList.add('active');
            document.getElementById(tabId).classList.add('active');
            if (tabId === 'today') {
                renderToday();
            } else if (tabId === 'history') {
                renderHistory();
            }
        });
    });
}

function initForm() {
    const form = document.getElementById('bookingForm');
    form.addEventListener('submit', function (e) {
        e.preventDefault();
        const formData = {
            name: document.getElementById('name').value.trim(),
            department: document.getElementById('department').value.trim(),
            seatId: document.getElementById('seatId').value.trim().toUpperCase(),
            startTime: document.getElementById('startTime').value,
            endTime: document.getElementById('endTime').value,
            remark: document.getElementById('remark').value.trim()
        };

        if (!validateBooking(formData)) {
            return;
        }

        if (hasTimeConflict(formData.seatId, formData.startTime, formData.endTime)) {
            showMessage('该工位在所选时间段内已被预约，请更换时间或工位', 'error');
            return;
        }

        const booking = {
            id: generateId(),
            ...formData,
            status: 'active',
            createdAt: new Date().toISOString(),
            cancelledAt: null
        };

        const bookings = loadBookings();
        bookings.push(booking);
        saveBookings(bookings);

        showMessage('预约成功！', 'success');
        form.reset();
        setDefaultTimes();
        renderToday();
        renderHistory();
    });
}

function validateBooking(data) {
    if (!data.name || !data.department || !data.seatId || !data.startTime || !data.endTime) {
        showMessage('请填写所有必填项', 'error');
        return false;
    }

    const start = new Date(data.startTime);
    const end = new Date(data.endTime);

    if (end <= start) {
        showMessage('结束时间必须晚于开始时间', 'error');
        return false;
    }

    if (end - start < 30 * 60 * 1000) {
        showMessage('预约时长至少30分钟', 'warning');
        return false;
    }

    return true;
}

function hasTimeConflict(seatId, startTime, endTime, excludeId = null) {
    const bookings = loadBookings();
    const newStart = new Date(startTime).getTime();
    const newEnd = new Date(endTime).getTime();

    for (const booking of bookings) {
        if (booking.status === 'cancelled') continue;
        if (excludeId && booking.id === excludeId) continue;
        if (booking.seatId.toUpperCase() !== seatId.toUpperCase()) continue;

        const existStart = new Date(booking.startTime).getTime();
        const existEnd = new Date(booking.endTime).getTime();

        if (newStart < existEnd && newEnd > existStart) {
            return true;
        }
    }
    return false;
}

function initFilters() {
    document.getElementById('searchBtn').addEventListener('click', renderHistory);
    document.getElementById('resetFilterBtn').addEventListener('click', function () {
        document.getElementById('filterSeat').value = '';
        document.getElementById('filterDate').value = '';
        renderHistory();
    });
    document.getElementById('filterSeat').addEventListener('keypress', function (e) {
        if (e.key === 'Enter') renderHistory();
    });
    document.getElementById('filterDate').addEventListener('keypress', function (e) {
        if (e.key === 'Enter') renderHistory();
    });
}

function getBookingStatus(booking) {
    if (booking.status === 'cancelled') return statusMap.cancelled;
    const now = new Date().getTime();
    const start = new Date(booking.startTime).getTime();
    const end = new Date(booking.endTime).getTime();
    if (now < start) return statusMap.upcoming;
    if (now >= start && now <= end) return statusMap.active;
    return statusMap.completed;
}

function renderToday() {
    const container = document.getElementById('todayList');
    const bookings = loadBookings();
    const todayStr = formatDate(new Date());

    const todayBookings = bookings.filter(b => {
        const startDate = formatDate(b.startTime);
        const endDate = formatDate(b.endTime);
        return startDate === todayStr || endDate === todayStr ||
            (new Date(b.startTime).getTime() <= new Date(todayStr + 'T23:59:59').getTime() &&
                new Date(b.endTime).getTime() >= new Date(todayStr + 'T00:00:00').getTime());
    });

    const sortedBookings = [...todayBookings].sort((a, b) => {
        if (a.status === 'cancelled' && b.status !== 'cancelled') return 1;
        if (a.status !== 'cancelled' && b.status === 'cancelled') return -1;
        return new Date(a.startTime) - new Date(b.startTime);
    });

    if (sortedBookings.length === 0) {
        container.innerHTML = `
            <div class="empty-state">
                <p>今日暂无工位预约</p>
            </div>
        `;
        return;
    }

    container.innerHTML = sortedBookings.map(b => createBookingCard(b, true)).join('');
    attachCancelHandlers();
}

function renderHistory() {
    const container = document.getElementById('historyList');
    const bookings = loadBookings();
    const filterSeat = document.getElementById('filterSeat').value.trim().toUpperCase();
    const filterDate = document.getElementById('filterDate').value;

    let filtered = [...bookings];

    if (filterSeat) {
        filtered = filtered.filter(b => b.seatId.toUpperCase().includes(filterSeat));
    }

    if (filterDate) {
        filtered = filtered.filter(b => {
            const startDate = formatDate(b.startTime);
            const endDate = formatDate(b.endTime);
            return startDate === filterDate || endDate === filterDate ||
                (new Date(b.startTime).getTime() <= new Date(filterDate + 'T23:59:59').getTime() &&
                    new Date(b.endTime).getTime() >= new Date(filterDate + 'T00:00:00').getTime());
        });
    }

    const sorted = filtered.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));

    if (sorted.length === 0) {
        container.innerHTML = `
            <div class="empty-state">
                <p>暂无匹配的预约记录</p>
            </div>
        `;
        return;
    }

    container.innerHTML = sorted.map(b => createBookingCard(b, false)).join('');
    attachCancelHandlers();
}

function createBookingCard(booking, showTodayHint) {
    const status = getBookingStatus(booking);
    const isCancelled = booking.status === 'cancelled';
    const cancelledClass = isCancelled ? 'cancelled' : '';
    const canCancel = !isCancelled && booking.status === 'active' && new Date(booking.startTime) > new Date();

    let cancelBtn = '';
    if (canCancel) {
        cancelBtn = `
            <button class="btn btn-danger btn-sm cancel-btn" data-id="${booking.id}">
                取消预约
            </button>
        `;
    }

    let cancelledInfo = '';
    if (isCancelled && booking.cancelledAt) {
        cancelledInfo = `
            <div class="booking-field" style="grid-column: 1 / -1; color: #e53e3e;">
                <span class="label">取消时间：</span>${formatDateTime(booking.cancelledAt)}
            </div>
        `;
    }

    const remarkHtml = booking.remark ? `
        <div class="booking-remark">
            备注：${escapeHtml(booking.remark)}
        </div>
    ` : '';

    const createdAtHtml = showTodayHint ? '' : `
        <div class="booking-field">
            <span class="label">创建时间：</span>${formatDateTime(booking.createdAt)}
        </div>
    `;

    return `
        <div class="booking-card ${cancelledClass}">
            <div class="booking-header">
                <span class="booking-seat">工位 ${escapeHtml(booking.seatId)}</span>
                <span class="booking-status ${status.class}">${status.text}</span>
            </div>
            <div class="booking-body">
                <div class="booking-field">
                    <span class="label">姓名：</span>${escapeHtml(booking.name)}
                </div>
                <div class="booking-field">
                    <span class="label">部门：</span>${escapeHtml(booking.department)}
                </div>
                ${createdAtHtml}
                ${cancelledInfo}
            </div>
            ${remarkHtml}
            <div class="booking-footer">
                <span class="booking-time-range">
                    ${formatDateTime(booking.startTime)} ~ ${formatDateTime(booking.endTime)}
                </span>
                ${cancelBtn}
            </div>
        </div>
    `;
}

function attachCancelHandlers() {
    document.querySelectorAll('.cancel-btn').forEach(btn => {
        btn.addEventListener('click', function () {
            const id = this.dataset.id;
            if (confirm('确定要取消这个预约吗？取消后记录将保留。')) {
                cancelBooking(id);
            }
        });
    });
}

function cancelBooking(id) {
    const bookings = loadBookings();
    const index = bookings.findIndex(b => b.id === id);
    if (index === -1) {
        showMessage('预约不存在', 'error');
        return;
    }

    bookings[index].status = 'cancelled';
    bookings[index].cancelledAt = new Date().toISOString();
    saveBookings(bookings);

    showMessage('预约已取消', 'success');
    renderToday();
    renderHistory();
}

function showMessage(text, type = 'success') {
    const messageEl = document.getElementById('message');
    messageEl.textContent = text;
    messageEl.className = `message ${type}`;
    messageEl.classList.remove('hidden');

    setTimeout(() => {
        messageEl.classList.add('hidden');
    }, 3000);
}

function escapeHtml(text) {
    const div = document.createElement('div');
    div.textContent = text;
    return div.innerHTML;
}
