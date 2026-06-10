import urllib.request, gzip, io
url = "https://storage.googleapis.com/eas-workflows-production/logs/ac47a7ca-0e83-4291-86c5-9588e1d4aa75/424db4a4-5da2-4e86-9bde-6d91f49a97f4/2026-06-04T14%3A17%3A59Z-0880494c-193a-4475-be07-ee7d895111e9.txt?X-Goog-Algorithm=GOOG4-RSA-SHA256&X-Goog-Credential=www-production%40exponentjs.iam.gserviceaccount.com%2F20260604%2Fauto%2Fstorage%2Fgoog4_request&X-Goog-Date=20260604T142327Z&X-Goog-Expires=900&X-Goog-SignedHeaders=host&X-Goog-Signature=cb586cd2b4603ac106fd63cad2052f6249726338b7060f7d94acec1c231f8e4717c06e01a356138b31fcdae5805577deba95ad64deacd657bc9027304e5773c947e8bca3e3029000bae21bf5ca726fbe24eee4038439da23ff68def4c27c7cc8c91af6ee8cfc4a1ae6f4f783b68c923ef3ee5fc45af41275730f41d7b04b0c755b7eacfa0095db806607b299b550761edf156d4906d980838ceb53b77c53dd095272071f48af33fa41d20aff3f8638fea91023c11c5c70e364de67e731520f5c4b705558f840b27d1c0cfa644c2ccd4b83965741d9af8977e0d50b8461403c0c3b5cdd2f16344be88f4f862b8f422d57b081b52c8237a1a61ca2bdd13040f5e6"
raw = urllib.request.urlopen(url).read()
try:
    print(gzip.decompress(raw).decode('utf-8'))
except Exception:
    print(raw.decode('utf-8', errors='replace'))
