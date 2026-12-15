p=r'C:\Cafe_Riel\frontend\src\pages\Reportes.tsx'
s=open(p,encoding='utf-8').read()
# check function exists
print('has fn', 'const descargarPdfDiario = async' in s)
# check scope: the button is around 250, fn should be before it
btn = s.find('void descargarPdfDiario()')
fn = s.find('const descargarPdfDiario = async')
print('fn', fn, 'btn', btn)
