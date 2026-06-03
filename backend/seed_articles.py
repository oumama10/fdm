import django, os
os.environ.setdefault("DJANGO_SETTINGS_MODULE", "config.settings.base")
django.setup()

from apps.resources.models import TypeArticle, Categorie, SousCategorie, Ressource

# === Create TypeArticle ===
type_conso, _ = TypeArticle.objects.get_or_create(nom_categorie="consommable")
type_bien, _ = TypeArticle.objects.get_or_create(nom_categorie="bien_inventaire")

print(f"TypeArticle: consommable (id={type_conso.pk}), bien_inventaire (id={type_bien.pk})")

# === Categories ===
CATEGORIES = {
    "consommable": [
        ("Fournitures de bureau", [
            "Papier A4", "Stylos", "Enveloppes", "Classeurs", "Agrafeuses",
            "Trombones", "Ciseaux", "Colle", "Marqueurs", "Cahiers",
        ]),
        ("Produits d'entretien", [
            "Savon liquide", "Desinfectant", "Papier toilette", "Sacs poubelle",
            "Balais", "Serpillieres", "Gants de menage",
        ]),
        ("Consommables informatiques", [
            "Toner imprimante HP", "Toner imprimante Canon", "Cartouche encre noire",
            "Cartouche encre couleur", "CD/DVD vierges", "Cles USB 16GB",
        ]),
        ("Fournitures medicales", [
            "Gants latex", "Masques chirurgicaux", "Coton hydrophile",
            "Sparadrap", "Compresses steriles", "Alcool medical",
        ]),
    ],
    "bien_inventaire": [
        ("Mobilier", [
            "Bureau individuel", "Chaise de bureau", "Armoire metallique",
            "Table de reunion", "Etagere", "Tableau blanc",
        ]),
        ("Equipement informatique", [
            "Ordinateur de bureau", "Ordinateur portable", "Ecran 24 pouces",
            "Imprimante laser", "Scanner", "Routeur Wi-Fi",
            "Clavier", "Souris", "Onduleur",
        ]),
        ("Equipement audiovisuel", [
            "Videoprojecteur", "Ecran de projection", "Haut-parleur",
            "Microphone", "Camera de surveillance",
        ]),
        ("Equipement de laboratoire", [
            "Microscope", "Centrifugeuse", "Balance de precision",
            "Agitateur magnetique", "Bain-marie",
        ]),
    ],
}

created_count = 0

for type_key, cat_list in CATEGORIES.items():
    type_obj = type_conso if type_key == "consommable" else type_bien
    for cat_name, articles in cat_list:
        cat, _ = Categorie.objects.get_or_create(
            nom_categorie=cat_name,
            id_type=type_obj,
            defaults={"description": ""},
        )
        # Create a default sous-categorie
        sous_cat, _ = SousCategorie.objects.get_or_create(
            nom_sous_categorie=f"{cat_name} - General",
            id_categorie=cat,
            defaults={"description": ""},
        )
        for article_name in articles:
            _, was_created = Ressource.objects.get_or_create(
                designation=article_name,
                id_type=type_obj,
                defaults={
                    "id_categorie": cat,
                    "id_sous_categorie": sous_cat,
                    "unite_mesure": "unite",
                    "description": "",
                },
            )
            if was_created:
                created_count += 1
                print(f"  CREATED: {article_name} ({type_key} / {cat_name})")
            else:
                print(f"  EXISTS:  {article_name}")

print(f"\nDone! Created {created_count} new articles.")
print(f"Total ressources: {Ressource.objects.count()}")
