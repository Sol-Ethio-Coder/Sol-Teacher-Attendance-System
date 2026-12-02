import { classLabel, STATUS, TYPE } from './utils.js';

const DEV = 'Developer: Sol Ethio Coder via https://sol-ethio-coder.netlify.app';
const LINK = 'https://sol-ethio-coder.netlify.app';

export async function exportExcel(rep, meta) {
  const XLSX = await import('xlsx');
  const wb = XLSX.utils.book_new();
  const head = [['Sol Teacher Attendance System'], [meta.title], [`Period: ${rep.from} to ${rep.to}`], [meta.scope], []];
  const sum = [...head,
    ['Student ID', 'Name', 'Grade', 'Section', 'Present', 'Absent', 'Late', 'Excused', 'Total', 'Rate %'],
    ...rep.byStudent.map((s) => [s.studentId, s.name, s.grade, s.section, s.present, s.absent, s.late, s.excused, s.total, s.rate]),
    [], ['Overall', '', '', '', rep.summary.present, rep.summary.absent, rep.summary.late, rep.summary.excused, rep.summary.total, rep.summary.rate], [], [DEV]];
  const ws1 = XLSX.utils.aoa_to_sheet(sum);
  ws1['!cols'] = [{ wch: 14 }, { wch: 28 }, { wch: 8 }, { wch: 8 }, { wch: 9 }, { wch: 9 }, { wch: 8 }, { wch: 9 }, { wch: 8 }, { wch: 8 }];
  XLSX.utils.book_append_sheet(wb, ws1, 'Summary');
  const det = rep.records.map((r) => ({ Date: r.date, Class: r.className, Subject: r.subject, Type: TYPE[r.type], 'Student ID': r.studentId, Name: r.name, Status: STATUS[r.status].label, Note: r.note }));
  XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(det), 'Records');
  const days = rep.byDate.map((d) => ({ Date: d.date, Present: d.present, Absent: d.absent, Late: d.late, Excused: d.excused }));
  XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(days), 'By day');
  XLSX.writeFile(wb, `${meta.file}.xlsx`);
}

export async function exportPdf(rep, meta) {
  const { default: jsPDF } = await import('jspdf');
  const { default: autoTable } = await import('jspdf-autotable');
  const doc = new jsPDF({ orientation: 'landscape', unit: 'pt', format: 'a4' });
  const W = doc.internal.pageSize.getWidth(), H = doc.internal.pageSize.getHeight();
  doc.setFont('helvetica', 'bold'); doc.setFontSize(17); doc.setTextColor(18, 55, 44);
  doc.text('Sol Teacher Attendance System', 40, 44);
  doc.setFontSize(12); doc.setTextColor(60); doc.text(meta.title, 40, 64);
  doc.setFont('helvetica', 'normal'); doc.setFontSize(10);
  doc.text(`Period: ${rep.from} to ${rep.to}   |   ${meta.scope}`, 40, 80);
  const s = rep.summary;
  doc.text(`Present ${s.present}   Absent ${s.absent}   Late ${s.late}   Excused ${s.excused}   Rate ${s.rate}%`, 40, 96);
  autoTable(doc, {
    startY: 108,
    head: [['Student ID', 'Name', 'Class', 'Present', 'Absent', 'Late', 'Excused', 'Total', 'Rate %']],
    body: rep.byStudent.map((r) => [r.studentId, r.name, classLabel(r.grade, r.section), r.present, r.absent, r.late, r.excused, r.total, r.rate]),
    headStyles: { fillColor: [26, 86, 66] }, styles: { fontSize: 9 }, alternateRowStyles: { fillColor: [244, 246, 244] },
    didParseCell: (d) => { if (d.section === 'body' && d.column.index === 8 && Number(d.cell.raw) < 75) { d.cell.styles.textColor = [190, 18, 60]; d.cell.styles.fontStyle = 'bold'; } },
    didDrawPage: () => {
      doc.setFontSize(9); doc.setTextColor(90);
      doc.textWithLink(DEV, 40, H - 20, { url: LINK });
      doc.text(`Page ${doc.internal.getCurrentPageInfo().pageNumber}`, W - 70, H - 20);
    },
    margin: { bottom: 36 },
  });
  doc.save(`${meta.file}.pdf`);
}
