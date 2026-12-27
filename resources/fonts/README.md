# Fonts for PDFs

`NotoSansBengali-Regular.ttf` and `NotoSansBengali-Bold.ttf` (Noto Sans Bengali, Google, SIL Open Font License 1.1).
The Mushak 6.3 tax invoice (`resources/views/pdf/service-invoice.blade.php`) embeds them, because the server that draws the
PDF has no Bengali font installed and would print empty boxes.
