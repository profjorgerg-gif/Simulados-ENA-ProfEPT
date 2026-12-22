import re, json
t=open('/tmp/bib/txt/b1.txt').read()
def cut(a,b):  # remove do marcador a até antes do marcador b
    global t; i=t.index(a); j=t.index(b,i); t=t[:i]+t[j:]
# cabeçalho e resumos estrangeiros
t=t[t.index('1 INTRODUÇÃO'):]
t=re.sub(r'Revista Brasileira da Educação Profissional e Tecnológica, v\. 1, n\. 23, e14776, 2023, p\. \d+ de 16 ?','',t)
# notas de rodapé e legendas
cut('“Um álbum de viagem espetacular. Os quatro','A memória e a história são')
cut('3 Para maior detalhamento','de que não temos nenhum Prêmio')
t=t.replace('Foi a lembrança de que não temos','Foi a lembrança de que não temos')
cut('4 Esta reflexão tem por base Rodrigues (2001) ','Para Machado (2005')
cut('5 “Pronta para o Catar.','Recorrentes casos de racismo')
cut('Fotografia 2: “Pronta para o Catar.','3 O TRABALHO E A')
cut('7Fundo Monetário Internacional','pesquisador vem citado')
cut('8 Totalidade social não significa','conhecimento de parte substantiva')
t=t.replace('pela sua equipe','')
t=t.replace('4.1 COMO','QUATROUM COMO').replace('4.2 A HIST','QUATRODOIS A HIST')
# remove marcadores de nota colados (ex.: imprensa.2, educação4, Catar.5, metonímia6, OCDE. 7, social8, relaciona.9, profissional.10, metodológico,3)
t=re.sub(r'(?<=[a-zà-úA-Z\.,\)])(\d{1,2})(?=[\s,\.])', '', t)
# citações entre parênteses com ano
t=re.sub(r'\s?\((?:[^()]*?\d{4}[a-z]?(?:, p\.? ?[\d\-–]+)?[^()]*?)\)', '', t)
t=re.sub(r'\s+',' ',t).replace('QUATROUM COMO','4.1 COMO').replace('QUATRODOIS A HIST','4.2 A HIST')
secs=[('1 INTRODUÇÃO','Introdução'),('2 O MUNDO DO TRABALHO E A EDUCAÇÃO PROFISSIONAL','O mundo do trabalho e a Educação Profissional'),('3 O TRABALHO E A (IN)DEPENDÊNCIA ECONÔMICA E SOCIAL','O trabalho e a independência econômica e social'),('4 A HISTÓRIA DA EDUCAÇÃO PROFISSIONAL: LUTAS E RESISTÊNCIA','A história da Educação Profissional: lutas e resistência'),('4.2 A HISTÓRIA DE EDUCAÇÃO PROFISSIONAL EM PROCESSO','A história da Educação Profissional em processo'),('5 CONSIDERAÇÕES FINAIS','Considerações finais')]
pos=[t.index(a) for a,_ in secs]+[len(t)]
partes=[]
for k,(a,tit) in enumerate(secs):
    corpo=t[pos[k]+len(a):pos[k+1]].strip()
    corpo=corpo.replace('4.1 COMO SE ESCREVE A HISTÓRIA DA EDUCAÇÃO PROFISSIONAL','Como se escreve a história da Educação Profissional.')
    partes.append({"titulo":tit,"texto":corpo})
ab=("Maria Ciavatta. História da Educação Profissional: esperanças, lutas e independências. Revista Brasileira da Educação Profissional e Tecnológica, volume 1, número 23, 2023. "
    "Texto completo narrado, publicado sob a licença Creative Commons Atribuição 4.0. As notas de rodapé, as legendas das fotografias e as referências entre parênteses foram omitidas na narração. ")
partes[0]["texto"]=ab+partes[0]["texto"]
json.dump(partes,open('/home/claude/vidwork/integral/ciavatta.json','w'),ensure_ascii=False)
for p in partes: print(p["titulo"],len(p["texto"].split()))
