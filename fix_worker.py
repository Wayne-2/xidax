from pathlib import Path

p = Path('worker/src/index.ts')
content = p.read_text()

# Fix 1: custom-build-uploads endpoint - change json() to jsonWithCors()
old1 = '''        const uploaded = await uploadImage(env, file);
            if (!uploaded.ok) return json({ error: uploaded.error }, uploaded.status);
            fileUrl = uploaded.url;
            fileName = file.name;
          }
          body = { txHash: String(fd.get("txHash") ?? ""), note: String(fd.get("note") ?? ""), fileUrl, fileName };
        } else {
          body = (await request.json().catch(() => null)) as Record<string, unknown> | null;
        }
        if (!body) return json({ error: "Invalid request." }, 400);
        const result = await submitProof(env, proofMatch[1], body);
        if (!result.ok) return json({ error: result.error }, result.status);
        return json({ status: result.session.status, session: result.session });
      }'''

new1 = '''        const uploaded = await uploadImage(env, file);
            if (!uploaded.ok) return json({ error: uploaded.error }, uploaded.status);
            fileUrl = uploaded.url;
            fileName = file.name;
          }
          body = { txHash: String(fd.get("txHash") ?? ""), note: String(fd.get("note") ?? ""), fileUrl, fileName };
        } else {
          body = (await request.json().catch(() => null)) as Record<string, unknown> | null;
        }
        if (!body) return json({ error: "Invalid request." }, 400);
        const result = await submitPaymentProof(env, proofMatch[1], body);
        if (!result.ok) return json({ error: result.error }, result.status);
        return jsonWithCors({ status: result.session.status, session: result.session }, request, env);
      }'''

if old1 in content:
    content = content.replace(old1, new1, 1)
    print("Fixed custom-build-uploads CORS")
else:
    print("ERROR: Could not find old1 pattern")
    # Show what's around line 1834
    lines = content.split('\n')
    for i, line in enumerate(lines):
        if 'api/custom-build-uploads' in line:
            print(f"Found at line {i+1}: {repr(lines[i])}")
            for j in range(max(0, i-2), min(len(lines), i+10)):
                print(f"  {j+1}: {repr(lines[j])}")
    exit(1)

p.write_text(content)
