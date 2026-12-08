import type { Metadata } from "next";
import Image from "next/image";
import { notFound } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { groupSkills, type EvidenceRow } from "@/lib/skills/profile";
import { FeaturedProjects } from "@/components/featured-projects";
import { SkillGroups } from "@/components/skill-groups";
import { GitHubIcon } from "@/components/icons";

export const instant = false;

type PublicProfileProps = {
  params: Promise<{ github_username: string }>;
};

export async function generateMetadata({ params }: PublicProfileProps): Promise<Metadata> {
  const { github_username } = await params;
  return { title: `${github_username} | LaunchPad profile` };
}

export default async function PublicProfilePage({ params }: PublicProfileProps) {
  const { github_username } = await params;
  // GitHub usernames are letters, numbers, and hyphens, up to 39 characters.
  // Checking that first means the case-insensitive match below has no wildcards in it.
  if (!/^[A-Za-z0-9-]{1,39}$/.test(github_username)) notFound();

  const supabase = await createClient();

  const { data: profile } = await supabase
    .from("profiles")
    .select("id, full_name, github_username, avatar_url, headline, is_public, role")
    // GitHub usernames ignore case, so /u/janedoe finds JaneDoe (#99).
    .ilike("github_username", github_username)
    .eq("is_public", true)
    .eq("role", "candidate")
    .maybeSingle();
  if (!profile) notFound();

  const [{ data: evidence }, { data: repos }] = await Promise.all([
    supabase
      .from("candidate_skills")
      .select("source, skill:skills(name, category), repository:repositories(name, url)")
      .eq("profile_id", profile.id),
    supabase
      .from("repositories")
      .select("id, name, url, primary_language, stars, is_featured, featured_description")
      .eq("profile_id", profile.id)
      .order("pushed_at", { ascending: false, nullsFirst: false }),
  ]);

  const groups = groupSkills((evidence ?? []) as EvidenceRow[]);
  const featured = (repos ?? []).filter((repo) => repo.is_featured && repo.featured_description);
  const name = profile.full_name || profile.github_username || "Candidate";

  return (
    <main className="mx-auto w-full max-w-6xl px-4 py-10 sm:px-6 sm:py-14">
      <section className="flex flex-col gap-6 rounded-3xl border border-border bg-card p-6 sm:flex-row sm:items-center sm:p-8">
        {profile.avatar_url ? (
          <span className="relative block h-20 w-20 shrink-0 overflow-hidden rounded-full bg-surface">
            <Image src={profile.avatar_url} alt="" fill sizes="80px" className="object-cover" />
          </span>
        ) : null}
        <div className="min-w-0">
          <h1 className="text-3xl font-extrabold tracking-tight">{name}</h1>
          {profile.headline && <p className="mt-2 text-muted">{profile.headline}</p>}
          <a
            href={`https://github.com/${profile.github_username}`}
            target="_blank"
            rel="noreferrer"
            className="mt-3 inline-flex items-center gap-1.5 text-sm font-semibold text-primary-text hover:underline"
          >
            <GitHubIcon className="h-4 w-4" />@{profile.github_username}
          </a>
        </div>
      </section>

      {featured.length > 0 && (
        <section aria-labelledby="public-featured-heading" className="mt-10">
          <h2 id="public-featured-heading" className="text-2xl font-extrabold tracking-tight">Featured projects</h2>
          <div className="mt-6">
            <FeaturedProjects
              projects={featured.map((repo) => ({
                id: repo.id,
                name: repo.name,
                url: repo.url,
                primaryLanguage: repo.primary_language,
                stars: repo.stars,
                description: repo.featured_description ?? "",
              }))}
            />
          </div>
        </section>
      )}

      {groups.length > 0 ? (
        <section aria-labelledby="public-skills-heading" className="mt-10">
          <h2 id="public-skills-heading" className="text-2xl font-extrabold tracking-tight">Verified skills</h2>
          <p className="mt-2 text-muted">Each skill links to repositories that prove it.</p>
          <div className="mt-6">
            <SkillGroups groups={groups} />
          </div>
        </section>
      ) : (
        <section className="mt-10 rounded-3xl border border-dashed border-border bg-surface px-6 py-12 text-center">
          <p className="text-muted">No verified skills have been shared yet.</p>
        </section>
      )}
    </main>
  );
}
