p=r'C:\Cafe_Riel\frontend\src\pages\Reportes.tsx'
s=open(p,encoding='utf-8').read()
# find a good anchor
i = s.find("const cargarResumen")
print(i)
print(repr(s[i:i+80]))
