p='src/auth/auth-identity.entity.ts'
s=open(r'C:\Cafe_Riel\backend\src\auth\auth-identity.entity.ts',encoding='utf-8').read()
old = """@Entity('auth_identities')
@Index(['provider', 'providerUserId'], { unique: true })
export class AuthIdentity {"""
new = """@Entity('auth_identities')
@Index(['provider', 'providerUserId'], { unique: true })
@Index(['userId', 'provider'], { unique: true })
export class AuthIdentity {"""
if old not in s:
    print('NOT FOUND'); raise SystemExit(1)
open(r'C:\Cafe_Riel\backend\src\auth\auth-identity.entity.ts','w',encoding='utf-8',newline='\n').write(s.replace(old,new))
print('ok')
