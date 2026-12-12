const finePerDay = 1000; // samakan dengan server/admin-loans.js

int overdueDays(String? dueAt) {
  final due = DateTime.tryParse('${dueAt}T00:00:00Z');
  if (due == null) return 0;
  final now = DateTime.now();
  final days = DateTime.utc(now.year, now.month, now.day).difference(due).inDays;
  return days > 0 ? days : 0;
}

/// Denda belum dibayar, atau estimasi bila belum dicatat admin.
int unpaidFine(Map loan) {
  final fine = loan['fine'];
  if (fine != null) {
    return fine['status'] == 'lunas' ? 0 : num.parse('${fine['amount']}').round();
  }
  return loan['status'] == 'dipinjam'
      ? overdueDays(loan['dueAt']) * finePerDay
      : 0;
}

const _days = ['Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu', 'Minggu'];
const serviceHours = 'Senin–Jumat · 08.00–15.30';

({bool open, String detail}) openStatus([DateTime? at]) {
  final now = at ?? DateTime.now();
  final workDay = now.weekday <= DateTime.friday;
  final minutes = now.hour * 60 + now.minute;
  if (workDay && minutes < 8 * 60) {
    return (open: false, detail: 'Buka hari ini pukul 08.00');
  }
  if (workDay && minutes < 15 * 60 + 30) {
    return (open: true, detail: 'Buka hari ini hingga 15.30');
  }
  var ahead = 1;
  var next = DateTime(now.year, now.month, now.day + ahead);
  while (next.weekday > DateTime.friday) {
    next = DateTime(now.year, now.month, now.day + ++ahead);
  }
  final label = ahead == 1 ? 'besok' : _days[next.weekday - 1];
  return (open: false, detail: 'Tutup · buka lagi $label pukul 08.00');
}