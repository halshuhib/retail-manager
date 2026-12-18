#!/usr/bin/env python3
"""Generate the formatted, protected RTL XLSX product template for متجري المتكامل."""
from pathlib import Path
from openpyxl import Workbook
from openpyxl.styles import Alignment, Border, Font, PatternFill, Protection, Side
from openpyxl.utils import get_column_letter
from openpyxl.worksheet.datavalidation import DataValidation

OUT = Path(__file__).with_name("قالب-منتجات-متجري-20-منتج.xlsx")
PRODUCTS = [
    ("سماعات بلوتوث لاسلكية", "628000000001", "إلكترونيات", 149, 92, 35, 8),
    ("شاحن سريع 25 واط", "628000000002", "إلكترونيات", 59, 31, 80, 15),
    ("كابل شحن مضفر 1م", "628000000003", "إلكترونيات", 35, 16, 120, 25),
    ("غطاء حماية جوال", "628000000004", "إكسسوارات", 45, 18, 64, 12),
    ("زجاج حماية شاشة", "628000000005", "إكسسوارات", 29, 9, 150, 30),
    ("مصباح مكتب LED", "628000000006", "المنزل", 89, 47, 28, 6),
    ("غلاية كهربائية 1.8 لتر", "628000000007", "أجهزة منزلية", 129, 76, 22, 5),
    ("خلاط يدوي كهربائي", "628000000008", "أجهزة منزلية", 179, 108, 16, 4),
    ("منظم أدراج بلاستيكي", "628000000009", "المنزل", 39, 19, 54, 10),
    ("حقيبة ظهر يومية", "628000000010", "حقائب", 159, 84, 31, 7),
    ("محفظة جلد صناعي", "628000000011", "حقائب", 79, 36, 42, 9),
    ("ساعة يد كلاسيكية", "628000000012", "إكسسوارات", 249, 132, 14, 3),
    ("نظارة شمسية", "628000000013", "إكسسوارات", 99, 44, 38, 8),
    ("كرسي مكتب مريح", "628000000014", "أثاث", 549, 335, 9, 2),
    ("طاولة جانبية خشبية", "628000000015", "أثاث", 229, 128, 12, 3),
    ("دفتر ملاحظات A5", "628000000016", "قرطاسية", 24, 10, 200, 40),
    ("أقلام حبر عبوة 10", "628000000017", "قرطاسية", 32, 15, 96, 20),
    ("زجاجة ماء رياضية", "628000000018", "رياضة", 54, 25, 73, 14),
    ("حصيرة يوغا", "628000000019", "رياضة", 119, 58, 26, 6),
    ("مروحة مكتب صغيرة", "628000000020", "أجهزة منزلية", 69, 34, 47, 10),
]

wb = Workbook()
ws = wb.active
ws.title = "المنتجات"
info = wb.create_sheet("التعليمات")
summary = wb.create_sheet("الملخص")

TEAL = "0E7C6F"; DARK = "173F3A"; GOLD = "E8A13A"; YELLOW = "FFF3C4"; GREEN = "DDF2E3"; SOFT = "EAF4F0"; WHITE = "FFFFFF"
thin = Side(style="thin", color="BFD8CF")
border = Border(left=thin, right=thin, top=thin, bottom=thin)
center = Alignment(horizontal="center", vertical="center", wrap_text=True)
right = Alignment(horizontal="right", vertical="center", wrap_text=True)
locked_hidden = Protection(locked=True, hidden=True)
locked = Protection(locked=True)
unlocked = Protection(locked=False)

for sheet in (ws, info, summary):
    sheet.sheet_view.rightToLeft = True
    sheet.sheet_properties.pageSetUpPr.fitToPage = True
    sheet.page_setup.orientation = "landscape"
    sheet.page_setup.paperSize = sheet.PAPERSIZE_A4
    sheet.page_setup.fitToWidth = 1
    sheet.page_setup.fitToHeight = 1
    sheet.page_margins.left = sheet.page_margins.right = 0.35
    sheet.page_margins.top = sheet.page_margins.bottom = 0.45
    sheet.print_options.horizontalCentered = True
    sheet.oddHeader.center.text = "متجري المتكامل — قالب المنتجات"
    sheet.oddFooter.center.text = "صفحة &P من &N"

# Products sheet
widths = [30, 19, 17, 15, 15, 18, 15, 15, 18, 18, 16]
for i, w in enumerate(widths, 1):
    ws.column_dimensions[get_column_letter(i)].width = w
ws.merge_cells("A1:K1")
c = ws["A1"]; c.value = "🏪 متجري المتكامل — قالب منتجات جاهز"; c.font = Font(name="Calibri", size=20, bold=True, color=WHITE); c.fill = PatternFill("solid", fgColor=TEAL); c.alignment = center; c.protection = locked
ws.row_dimensions[1].height = 38
ws.merge_cells("A2:K2")
c = ws["A2"]; c.value = "عدّل الخلايا الصفراء فقط (20 منتجًا مثالًا) — الخلايا الخضراء حسابات تلقائية مقفلة ومخفية المعادلات"; c.font = Font(name="Calibri", size=13, bold=True, color=DARK); c.fill = PatternFill("solid", fgColor="FDF0D8"); c.alignment = center; c.protection = locked
ws.row_dimensions[2].height = 28
ws.merge_cells("A3:K3")
c = ws["A3"]; c.value = "عند الاستيراد: الحد الأقصى 512 كيلوبايت، الباركود المكرر يُتخطى مع تقرير، والكمية الافتتاحية تدخل المستودع الرئيسي"; c.font = Font(name="Calibri", size=11, color="5D7A74"); c.alignment = center; c.protection = locked
ws.row_dimensions[3].height = 24

headers = ["اسم المنتج", "الباركود", "الفئة", "سعر البيع شامل الضريبة", "التكلفة", "الكمية الافتتاحية", "حد التنبيه", "هامش الربح بعد استخراج الضريبة", "قيمة المخزون بالتكلفة", "قيمة المخزون بسعر البيع شامل الضريبة", "حالة المخزون"]
for col, h in enumerate(headers, 1):
    c = ws.cell(row=4, column=col, value=h)
    c.font = Font(name="Calibri", size=12, bold=True, color=WHITE)
    c.fill = PatternFill("solid", fgColor=TEAL if col <= 7 else "1D7A4F")
    c.alignment = center; c.border = border; c.protection = locked
ws.row_dimensions[4].height = 34

for r, product in enumerate(PRODUCTS, 5):
    ws.row_dimensions[r].height = 24
    for col, value in enumerate(product, 1):
        c = ws.cell(row=r, column=col, value=value)
        c.font = Font(name="Calibri", size=12, color=DARK)
        c.fill = PatternFill("solid", fgColor=YELLOW)
        c.border = border; c.protection = unlocked
        c.alignment = right if col in (1, 3) else center
        if col == 2: c.number_format = "@"
        if col in (4, 5): c.number_format = '#,##0.00 "ر.س"'
        if col in (6, 7): c.number_format = '#,##0'
    formulas = {
        8: f'=IF(D{r}=0,0,(D{r}/(1+الملخص!$B$11)-E{r})/(D{r}/(1+الملخص!$B$11)))',
        9: f'=F{r}*E{r}',
        10: f'=F{r}*D{r}',
        11: f'=IF(A{r}="","",IF(F{r}<=G{r},"⚠ تنبيه نفاد","جيد"))',
    }
    for col, formula in formulas.items():
        c = ws.cell(row=r, column=col, value=formula)
        c.font = Font(name="Calibri", size=12, bold=True, color=DARK)
        c.fill = PatternFill("solid", fgColor=GREEN)
        c.border = border; c.alignment = center; c.protection = locked_hidden
        c.number_format = '0.0%' if col == 8 else ('#,##0.00 "ر.س"' if col in (9, 10) else 'General')

total_row = 25
ws.merge_cells(f"A{total_row}:C{total_row}")
c = ws.cell(row=total_row, column=1, value="الإجمالي (20 منتجًا مثالًا)")
c.font = Font(name="Calibri", size=13, bold=True, color=WHITE); c.fill = PatternFill("solid", fgColor=DARK); c.alignment = center; c.border = border; c.protection = locked
for col in (2, 3):
    c = ws.cell(row=total_row, column=col); c.fill = PatternFill("solid", fgColor=DARK); c.border = border; c.protection = locked
total_formulas = {4: "=SUM(D5:D24)", 5: "=SUM(E5:E24)", 6: "=SUM(F5:F24)", 7: "=SUM(G5:G24)", 8: "=IF(J25=0,0,(J25/(1+الملخص!$B$11)-I25)/(J25/(1+الملخص!$B$11)))", 9: "=SUM(I5:I24)", 10: "=SUM(J5:J24)", 11: '=COUNTIF(K5:K24,"⚠ تنبيه نفاد")&" تنبيه"'}
for col, formula in total_formulas.items():
    c = ws.cell(row=total_row, column=col, value=formula)
    c.font = Font(name="Calibri", size=12, bold=True, color=WHITE); c.fill = PatternFill("solid", fgColor=DARK)
    c.alignment = center; c.border = border; c.protection = locked_hidden
    c.number_format = '0.0%' if col == 8 else ('#,##0' if col in (6, 7) else ('#,##0.00 "ر.س"' if col in (4, 5, 9, 10) else 'General'))
ws.row_dimensions[total_row].height = 30
ws.auto_filter.ref = "A4:K24"
ws.freeze_panes = "A5"
ws.print_title_rows = "1:4"
ws.print_area = "A1:K25"
ws.sheet_properties.pageSetUpPr.fitToPage = True

dv_money = DataValidation(type="decimal", operator="greaterThanOrEqual", formula1="0", allow_blank=True, showErrorMessage=True, errorTitle="قيمة غير صحيحة", error="أدخل مبلغًا صفرًا أو أكبر", promptTitle="مبلغ", prompt="أدخل المبلغ بالريال")
dv_qty = DataValidation(type="whole", operator="greaterThanOrEqual", formula1="0", allow_blank=True, showErrorMessage=True, errorTitle="كمية غير صحيحة", error="أدخل عددًا صحيحًا صفرًا أو أكبر")
ws.add_data_validation(dv_money); ws.add_data_validation(dv_qty)
dv_money.add("D5:E24"); dv_qty.add("F5:G24")

# Instructions
info.column_dimensions["A"].width = 28
info.column_dimensions["B"].width = 95
info.merge_cells("A1:B1")
c = info["A1"]; c.value = "تعليمات استخدام قالب المنتجات"; c.font = Font(name="Calibri", size=20, bold=True, color=WHITE); c.fill = PatternFill("solid", fgColor=TEAL); c.alignment = center; c.protection = locked
info.row_dimensions[1].height = 40
instructions = [
    ("1. عدّل الأصفر فقط", "الخلايا الصفراء في ورقة «المنتجات» للإدخال: الاسم والباركود والفئة وسعر البيع شامل الضريبة والتكلفة والكمية الافتتاحية وحد التنبيه. سعر البيع هو ما يدفعه العميل؛ تُستخرج الضريبة منه ولا تُضاف فوقه."),
    ("2. الأخضر تلقائي", "هامش الربح وقيمة المخزون وحالة التنبيه والإجماليات حسابات جاهزة مقفلة، ومعادلاتها مخفية ولا تظهر في شريط الصيغة."),
    ("3. الأمثلة العشرون", "استبدل المنتجات العشرين المثال بمنتجات محلك، أو عدّلها. اترك الباركود نصًا حتى لا تضيع الأصفار في أوله."),
    ("4. الاستيراد", "من متجري المتكامل افتح «المنتجات والمخزون» ثم ارفع هذا الملف XLSX. الحد الأقصى للتجربة 512 كيلوبايت."),
    ("5. الأخطاء والتكرار", "الباركود المكرر والصفوف الناقصة أو غير الرقمية تُتخطى ويظهر تقرير برقم الصف، والكمية الافتتاحية تدخل المستودع الرئيسي."),
    ("6. الضريبة", "نسبة الضريبة المستخرجة في ورقة «الملخص» افتراضيًا 15% للمسجل ضريبيًا. إن لم تكن مسجلًا برقم ضريبي صحيح فاجعلها 0%؛ فلن تُستخدم الضريبة في النظام."),
    ("7. الحماية", "الورقة محمية حتى لا تُكسر الحسابات بالخطأ. لا تغيّر أسماء الأعمدة أو ترتيبها قبل الاستيراد."),
]
for r, (a, b) in enumerate(instructions, 3):
    info.row_dimensions[r].height = 42
    for col, value in enumerate((a, b), 1):
        c = info.cell(row=r, column=col, value=value)
        c.font = Font(name="Calibri", size=13, bold=(col == 1), color=DARK)
        c.fill = PatternFill("solid", fgColor=SOFT if col == 1 else WHITE)
        c.alignment = right; c.border = border; c.protection = locked
info.print_area = "A1:B9"

# Summary
summary.column_dimensions["A"].width = 42
summary.column_dimensions["B"].width = 28
summary.merge_cells("A1:B1")
c = summary["A1"]; c.value = "ملخص قالب المنتجات"; c.font = Font(name="Calibri", size=20, bold=True, color=WHITE); c.fill = PatternFill("solid", fgColor=TEAL); c.alignment = center; c.protection = locked
summary.row_dimensions[1].height = 40
rows = [
    ("عدد المنتجات", "=COUNTA(المنتجات!A5:A24)", '#,##0'),
    ("إجمالي الكمية الافتتاحية", "=المنتجات!F25", '#,##0'),
    ("قيمة المخزون بالتكلفة", "=المنتجات!I25", '#,##0.00 "ر.س"'),
    ("قيمة المخزون بسعر البيع شامل الضريبة", "=المنتجات!J25", '#,##0.00 "ر.س"'),
    ("الربح المتوقع بعد استخراج الضريبة", "=B6/(1+B11)-B5", '#,##0.00 "ر.س"'),
    ("هامش الربح العام بعد استخراج الضريبة", "=المنتجات!H25", '0.0%'),
    ("منتجات عند حد التنبيه أو أقل", '=COUNTIF(المنتجات!K5:K24,"⚠ تنبيه نفاد")', '#,##0'),
]
for r, (label, formula, fmt) in enumerate(rows, 3):
    summary.row_dimensions[r].height = 30
    c = summary.cell(row=r, column=1, value=label); c.font = Font(name="Calibri", size=13, bold=True, color=DARK); c.fill = PatternFill("solid", fgColor=SOFT); c.alignment = right; c.border = border; c.protection = locked
    c = summary.cell(row=r, column=2, value=formula); c.font = Font(name="Calibri", size=14, bold=True, color=DARK); c.fill = PatternFill("solid", fgColor=GREEN); c.alignment = center; c.border = border; c.protection = locked_hidden; c.number_format = fmt
# Extracted VAT controls (rate is the only unlocked summary input)
summary.row_dimensions[10].height = 30
c = summary.cell(row=10, column=1, value="الضريبة المستخرجة من قيمة المخزون")
c.font = Font(name="Calibri", size=13, bold=True, color=DARK); c.fill = PatternFill("solid", fgColor=SOFT); c.alignment = right; c.border = border; c.protection = locked
c = summary.cell(row=10, column=2, value="=B6-B6/(1+B11)")
c.font = Font(name="Calibri", size=14, bold=True, color=DARK); c.fill = PatternFill("solid", fgColor=GREEN); c.alignment = center; c.border = border; c.protection = locked_hidden; c.number_format = '#,##0.00 "ر.س"'
summary.row_dimensions[11].height = 30
c = summary.cell(row=11, column=1, value="نسبة الضريبة المستخرجة (15% للمسجل، 0% لغير المسجل)")
c.font = Font(name="Calibri", size=13, bold=True, color=DARK); c.fill = PatternFill("solid", fgColor=SOFT); c.alignment = right; c.border = border; c.protection = locked
c = summary.cell(row=11, column=2, value=0.15)
c.font = Font(name="Calibri", size=14, bold=True, color=DARK); c.fill = PatternFill("solid", fgColor=YELLOW); c.alignment = center; c.border = border; c.protection = unlocked; c.number_format = '0.0%'
summary.merge_cells("A12:B12")
c = summary.cell(row=12, column=1, value="سعر البيع شامل الضريبة: يدفع العميل السعر المعروض، وتُستخرج الضريبة منه ولا تُضاف فوقه")
c.font = Font(name="Calibri", size=12, bold=True, color=DARK); c.fill = PatternFill("solid", fgColor="FDF0D8"); c.alignment = center; c.border = border; c.protection = locked
summary.row_dimensions[12].height = 34
summary.print_area = "A1:B12"

for sheet in (ws, info, summary):
    sheet.protection.sheet = True
    sheet.protection.password = "retail-template-2026"
    sheet.protection.enable()
    sheet.protection.formatCells = False
    sheet.protection.formatColumns = False
    sheet.protection.formatRows = False
    sheet.protection.insertRows = True
    sheet.protection.deleteRows = True
    sheet.protection.sort = False
    sheet.protection.autoFilter = False

wb.properties.creator = "متجري المتكامل"
wb.properties.title = "قالب منتجات متجري — 20 منتجًا"
wb.properties.description = "قالب Excel عربي RTL منسق ومحمي لاستيراد منتجات متجري المتكامل"
wb.active = wb["المنتجات"]
wb.save(OUT)
print(OUT, OUT.stat().st_size)
