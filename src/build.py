import pathlib
d=pathlib.Path(__file__).parent
css=(d/'ref.css').read_text()+'\n'+(d/'page.css').read_text()
js='{\n'+'\n'.join((d/f).read_text() for f in ['app1.js','app2.js','app3.js'])+'\n}'
assert '</script' not in js.lower()
head=(d/'head.html').read_text().replace('{{CSS}}',css)
body=''.join((d/f).read_text() for f in ['body1.html','body2.html','body3.html']).replace('{{JS}}',js)
(d.parent/'index.html').write_text(head+body)
print(len(head+body))
