use fontdb::{Database, Source, Style};
use serde::{Deserialize, Serialize};
use std::collections::BTreeSet;
use std::fs;
use std::sync::Arc;

#[derive(Debug, Clone, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct FontQuery {
    pub base_name: String,
    pub family: String,
    #[serde(default = "default_weight")]
    pub weight: u16,
    #[serde(default)]
    pub italic: bool,
}

fn default_weight() -> u16 {
    400
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct MatchedSystemFont {
    pub name: String,
    pub family: String,
    pub post_script_name: String,
    pub weight: u16,
    pub italic: bool,
    pub bytes: Vec<u8>,
}

/// Cross-platform OS system font index backed by `fontdb` (Windows, macOS, Linux).
/// Zero network access — strictly inspects local OS font directories.
pub struct SystemFontIndex {
    db: Database,
}

impl SystemFontIndex {
    pub fn load_system() -> Self {
        let mut db = Database::new();
        db.load_system_fonts();
        Self { db }
    }

    pub fn family_count(&self) -> usize {
        self.list_families().len()
    }

    pub fn list_families(&self) -> Vec<String> {
        let mut set = BTreeSet::new();
        for face in self.db.faces() {
            for (name, _) in &face.families {
                if !name.trim().is_empty() {
                    set.insert(name.clone());
                }
            }
        }
        set.into_iter().collect()
    }

    pub fn find_font(&self, query: &FontQuery) -> Option<MatchedSystemFont> {
        let target_family = normalize_key(&query.family);
        let target_base = normalize_key(&strip_subset_tag(&query.base_name));

        let mut best: Option<(i32, &fontdb::FaceInfo)> = None;

        for face in self.db.faces() {
            let ps_norm = normalize_key(&face.post_script_name);
            let mut score: i32 = 0;

            if !target_base.is_empty() && ps_norm == target_base {
                score += 120;
            }
            for (fam, _) in &face.families {
                let fam_norm = normalize_key(fam);
                if !target_family.is_empty() && fam_norm == target_family {
                    score += 100;
                } else if !target_family.is_empty()
                    && (fam_norm.contains(&target_family) || target_family.contains(&fam_norm))
                {
                    score += 45;
                }
            }

            if score == 0 {
                continue;
            }

            // Reward weight and italic accuracy
            let weight_diff = (face.weight.0 as i32 - query.weight as i32).abs();
            score -= weight_diff / 25;

            let face_italic = matches!(face.style, Style::Italic | Style::Oblique);
            if face_italic == query.italic {
                score += 15;
            } else {
                score -= 20;
            }

            // Prefer TrueType/OpenType single-face files over TTC collections when tied
            if face.index == 0 {
                score += 4;
            }

            if best.map(|(s, _)| score > s).unwrap_or(true) {
                best = Some((score, face));
            }
        }

        let (_, matched) = best?;
        let bytes = read_face_bytes(matched)?;
        let family = matched
            .families
            .first()
            .map(|(n, _)| n.clone())
            .unwrap_or_else(|| query.family.clone());
        let name = if matched.post_script_name.is_empty() {
            family.clone()
        } else {
            matched.post_script_name.clone()
        };

        Some(MatchedSystemFont {
            name,
            family,
            post_script_name: matched.post_script_name.clone(),
            weight: matched.weight.0,
            italic: matches!(matched.style, Style::Italic | Style::Oblique),
            bytes,
        })
    }
}

fn strip_subset_tag(name: &str) -> String {
    if name.len() > 7 && name.as_bytes()[6] == b'+' && name[..6].bytes().all(|b| b.is_ascii_uppercase()) {
        name[7..].to_string()
    } else {
        name.to_string()
    }
}

fn normalize_key(s: &str) -> String {
    s.chars()
        .filter(|c| c.is_alphanumeric())
        .flat_map(|c| c.to_lowercase())
        .collect()
}

fn read_face_bytes(face: &fontdb::FaceInfo) -> Option<Vec<u8>> {
    match &face.source {
        Source::File(path) => fs::read(path).ok(),
        Source::Binary(data) => Some(data.as_ref().as_ref().to_vec()),
        Source::SharedFile(_, data) => Some(Arc::as_ref(data).as_ref().to_vec()),
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn discovers_real_os_fonts_on_host_and_loads_valid_binary() {
        let index = SystemFontIndex::load_system();
        let families = index.list_families();
        assert!(
            !families.is_empty(),
            "Expected at least one installed OS font on this machine"
        );

        let query = FontQuery {
            base_name: "ABCDEF+LiberationSans-Bold".to_string(),
            family: "Liberation Sans".to_string(),
            weight: 700,
            italic: false,
        };
        if families.iter().any(|f| f.eq_ignore_ascii_case("Liberation Sans")) {
            let matched = index.find_font(&query).expect("Should match Liberation Sans Bold");
            assert_eq!(matched.family, "Liberation Sans");
            assert!(matched.weight >= 600);
            assert!(matched.bytes.len() > 10_000);
        }
    }
}
