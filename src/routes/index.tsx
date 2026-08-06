import { absUrl } from "@/lib/seo-head";
...
                <p className="mt-2 text-sm font-semibold text-foreground">
                  Arriving in <span className="text-primary">14 min</span>
                </p>
                <p className="text-xs text-muted-foreground">Basket of 8 items</p>
              </motion.div>
              <motion.div
                initial={{ opacity: 0, x: 10 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ duration: 0.5, delay: 0.8 }}
                className="absolute -top-4 -right-4 hidden rounded-2xl border border-border bg-card p-3 shadow-[var(--shadow-card)] sm:block"
              >
                <div className="flex items-center gap-2">
                  <span className="grid size-8 place-items-center rounded-xl bg-primary/10 text-primary">
                    <Sparkles className="size-4" />
                  </span>
                  <div>
                    <p className="text-xs font-semibold text-foreground">AI Nutrition</p>
                    <p className="text-[10px] text-muted-foreground">On every product</p>
                  </div>
                </div>
              </motion.div>
            </motion.div>
          </div>
        </section>

        {/* Trust strip */}
        <section className="border-y border-border/60 bg-card/40">
          <div className="mx-auto max-w-7xl grid grid-cols-2 gap-6 px-6 py-8 md:grid-cols-4">
            {TRUST.map((t, i) => (
              <Reveal
                key={t.label}
                direction="up"
                delay={i * 0.06}
                className="flex items-center gap-3"
              >
                <span className="grid size-10 place-items-center rounded-xl bg-primary/10 text-primary">
                  <t.icon className="size-5" />
                </span>
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-foreground truncate">{t.label}</p>
                  <p className="text-xs text-muted-foreground truncate">{t.note}</p>
                </div>
              </Reveal>
            ))}
          </div>
        </section>

        {/* Categories */}
        <section className="mx-auto max-w-7xl px-4 sm:px-6 py-20">
          <Reveal direction="up" className="flex items-end justify-between mb-10">
            <div>
              <p className="text-xs font-bold uppercase tracking-[0.2em] text-primary">
                Shop by category
              </p>
              <h2 className="mt-2 font-serif text-5xl md:text-6xl font-normal text-foreground tracking-[-0.02em] leading-[0.95]">
                Curated categories
              </h2>
            </div>
          </Reveal>
          <div
            className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4"
            style={{ perspective: "1200px" }}
          >
            {CATEGORIES.map((c, i) => {
              const Icon = CATEGORY_ICONS[c.slug] ?? Leaf;
              return (
                <motion.div
                  key={c.slug}
                  initial={{ opacity: 0, y: 24 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true, margin: "-40px" }}
                  transition={{ duration: 0.5, delay: i * 0.05, ease: "easeOut" }}
                  whileHover={{ rotateX: -4, rotateY: 4, translateY: -6 }}
                  style={{ transformStyle: "preserve-3d" }}
                >
                  <Link
                    to="/category/$slug"
                    params={{ slug: c.slug }}
                    className="group relative block aspect-[4/5] overflow-hidden rounded-3xl ring-1 ring-border/70 shadow-[var(--shadow-card)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                  >
                    {c.image && (
                      <img
                        src={c.image}
                        alt={`${c.name} category — fresh ${c.name.toLowerCase()} from VeggieDoor`}
                        width={800}
                        height={1000}
                        loading="lazy"
                        decoding="async"
                        className="absolute inset-0 h-full w-full object-cover transition-transform duration-[900ms] ease-out group-hover:scale-110"
                      />
                    )}
                    <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/30 to-transparent" />
                    <div className="absolute inset-0 bg-gradient-to-br from-primary/0 via-primary/0 to-primary/20 opacity-0 mix-blend-overlay transition-opacity duration-500 group-hover:opacity-100" />
                    <span className="absolute right-4 top-4 grid size-11 place-items-center rounded-2xl bg-white/15 text-white ring-1 ring-white/25 backdrop-blur-md transition-transform duration-500 group-hover:scale-110 group-hover:rotate-[-6deg]">
                      <Icon className="size-5" strokeWidth={1.6} aria-hidden="true" />
                    </span>
                    <div className="absolute inset-x-0 bottom-0 p-4 sm:p-5">
                      <p className="text-[10px] font-bold uppercase tracking-[0.24em] text-white/70">
                        {String(i + 1).padStart(2, "0")}
                      </p>
                      <h3 className="mt-1 font-serif text-2xl font-normal leading-none tracking-tight text-white">
                        {c.name}
                      </h3>
                      <p className="mt-1.5 text-xs text-white/75 truncate">{c.short}</p>
                      <span className="mt-3 inline-flex items-center gap-1 text-[11px] font-semibold text-white/90 transition-transform group-hover:translate-x-1">
                        Explore <ArrowRight className="size-3" aria-hidden />
                      </span>
                    </div>
                  </Link>
                </motion.div>
              );
            })}
          </div>
        </section>

        {/* Featured products */}
        <section className="bg-muted/30 border-y border-border/60">
          <div className="mx-auto max-w-7xl px-4 sm:px-6 py-20">
            <div className="flex items-end justify-between mb-10">
              <div>
                <p className="text-xs font-bold uppercase tracking-[0.2em] text-primary">
                  Today's harvest
                </p>
                <h2 className="mt-2 font-serif text-5xl md:text-6xl font-normal text-foreground tracking-[-0.02em] leading-[0.95]">
                  Bestsellers this week
                </h2>
              </div>
              <Link
                to="/category/$slug"
                params={{ slug: "seasonal" }}
                className="hidden sm:inline text-sm font-medium text-primary hover:underline underline-offset-4"
              >
                Browse all →
              </Link>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
              {featured.map((p, i) => (
                <ProductCard key={p.slug} product={p} index={i} />
              ))}
            </div>
          </div>
        </section>

        {/* Seasonal */}
        {seasonal.length > 0 && (
          <section className="mx-auto max-w-7xl px-4 sm:px-6 py-20">
            <div className="flex items-end justify-between mb-10">
              <div>
                <p className="text-xs font-bold uppercase tracking-[0.2em] text-primary">
                  At their peak
                </p>
                <h2 className="mt-2 font-serif text-5xl md:text-6xl font-normal text-foreground tracking-[-0.02em] leading-[0.95]">
                  In season right now
                </h2>
              </div>
              <Link
                to="/category/$slug"
                params={{ slug: "seasonal" }}
                className="hidden sm:inline text-sm font-medium text-primary hover:underline underline-offset-4"
              >
                See all →
              </Link>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
              {seasonal.map((p, i) => (
                <ProductCard key={p.slug} product={p} index={i} />
              ))}
            </div>
          </section>
        )}

        {/* Why VeggieDoor */}
        <section className="mx-auto max-w-7xl px-6 py-24">
          <div className="grid gap-12 md:grid-cols-3">
            {[
              {
                icon: ShieldCheck,
                title: "Certified harvest",
                body: "Every partner farm passes a 42-point soil and water quality assessment before joining VeggieDoor.",
              },
              {
                icon: Truck,
                title: "Cold-chain speed",
                body: "Temperature-controlled transit locks in nutrition and crispness from field to your kitchen.",
              },
              {
                icon: Sparkles,
                title: "AI Nutrition Assistant",
                body: "Ask anything about calories, vitamins, benefits or recipes — answers scale to the weight you pick.",
              },
            ].map((f) => (
              <div key={f.title}>
                <span className="grid size-11 place-items-center rounded-2xl bg-primary/10 text-primary">
                  <f.icon className="size-5" />
                </span>
                <h3 className="mt-6 font-serif text-3xl font-normal text-foreground tracking-tight">
                  {f.title}
                </h3>
                <p className="mt-2 text-sm text-muted-foreground leading-relaxed max-w-sm">
                  {f.body}
                </p>
              </div>
            ))}
          </div>
        </section>

        {/* Testimonials */}
        <section className="bg-card border-y border-border/60">
          <div className="mx-auto max-w-7xl px-6 py-24">
            <p className="text-xs font-bold uppercase tracking-[0.2em] text-primary">
              Loved by kitchens
            </p>
            <h2 className="mt-2 font-serif text-5xl md:text-6xl font-normal text-foreground tracking-[-0.02em] leading-[0.95] max-w-2xl">
              Real reviews from real customers.
            </h2>
            <div className="mt-12 grid gap-6 md:grid-cols-3">
              {testimonials.map((t) => (
                <figure
                  key={t.id}
                  className="rounded-3xl border border-border/60 bg-background p-6"
                  style={{ boxShadow: "var(--shadow-card)" }}
                >
                  <div className="flex gap-1 text-amber-400">
                    {[...Array(t.rating ?? 5)].map((_, i) => (
                      <Star key={i} className="size-4 fill-current" />
                    ))}
                  </div>
                  <blockquote className="mt-4 text-sm leading-relaxed text-foreground">
                    "{t.quote}"
                  </blockquote>
                  <figcaption className="mt-6 text-xs text-muted-foreground">
                    <span className="font-semibold text-foreground">{t.name}</span>
                    {t.city ? ` · ${t.city}` : ""}
                  </figcaption>
                </figure>
              ))}
            </div>
          </div>
        </section>

        {/* FAQ */}
        <section className="mx-auto max-w-4xl px-6 py-24">
          <div className="text-center">
            <p className="text-xs font-bold uppercase tracking-[0.2em] text-primary">Questions</p>
            <h2 className="mt-2 font-serif text-4xl md:text-5xl font-black text-foreground tracking-tight">
              Everything you might ask.
            </h2>
          </div>
          <div className="mt-12 space-y-3">
            {faqs.map((f) => (
              <details
                key={f.q}
                className="group rounded-2xl border border-border/60 bg-card p-5 open:shadow-[var(--shadow-card)]"
              >
                <summary className="flex cursor-pointer list-none items-center justify-between gap-4 text-sm font-semibold text-foreground">
                  {f.q}
                  <span className="grid size-6 shrink-0 place-items-center rounded-full bg-primary/10 text-primary transition-transform group-open:rotate-45">
                    +
                  </span>
                </summary>
                <p className="mt-3 text-sm text-muted-foreground leading-relaxed">{f.a}</p>
              </details>
            ))}
          </div>
        </section>
      </main>
      <Footer />
      {searchOpen && (
        <Suspense fallback={null}>
          <SearchModal
            modal
            open={searchOpen}
            onOpenChange={setSearchOpen}
            placeholder="Search vegetables, fruits, herbs…"
            onQueryChange={setQuery}
            results={results}
            fallbackResults={fallbackResults}
            trendingQueries={trendingQueries}
            persistHighlightKey="veggiedoor:hero-search-highlight"
            categoryFilters={CATEGORIES.map((c) => ({
              label: c.name,
              slug: c.slug,
              icon: <Sparkle className="h-3 w-3" />,
            }))}
            recent={recent}
            onSelectRecent={(q) => setQuery(q)}
            onClearRecent={() => persistRecent([])}
            onSubmitQuery={(q) => {
              const hit = searchProductsRanked(q, 1)[0];
              if (hit) {
                pushRecent(q);
                setSearchOpen(false);
                navigate({ to: "/product/$slug", params: { slug: hit.product.slug } });
              }
            }}
            onSelectResult={(r) => {
              const slug = r.href?.replace(/^\/product\//, "");
              const product = slug ? getProduct(slug) : undefined;
              if (product) {
                pushRecent(product.name);
                setSearchOpen(false);
                navigate({ to: "/product/$slug", params: { slug: product.slug } });
              }
            }}
            tags={[]}
            quickActions={CATEGORIES.slice(0, 3).map((c) => ({
              label: `Browse ${c.name}`,
              icon: <Plus className="h-[15px] w-[15px]" />,
              shortcut: c.slug[0]?.toUpperCase(),
              onClick: () => {
                setSearchOpen(false);
                navigate({ to: "/category/$slug", params: { slug: c.slug } });
              },
            }))}
            files={[
              {
                name: "Seasonal harvest guide",
                ext: ".pdf",
                icon: <FileArrowDown className="h-[15px] w-[15px]" />,
                verified: true,
              },
            ]}
          />
        </Suspense>
      )}
    </div>
  );
}
