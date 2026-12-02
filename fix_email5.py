from pathlib import Path

p = Path('worker/src/index.ts')
content = p.read_text()

# Find and fix the custom-build-uploads endpoint
start = content.find('if (request.method === "POST" && path === "/api/custom-build-uploads")')
if start == -1:
    print("ERROR: start not found")
    exit(1)

end = content.find("      if (request.method === \"POST\" && path === \"/api/custom-build-requests\")", start)
if end == -1:
    print("ERROR: end not found")
    exit(1)

new_section = '''        const uploaded = await uploadImage(env, file);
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
      }

'''

content = content[:start] + new_section + content[end:]

p.write_text(content)
print('Fixed worker/src/index.ts')
