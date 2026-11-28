# AI project operating instructions

Respect existing repository documentation, publishing/deployment policies and current workflows. Do not overwrite concurrent work.

## ECC 기반 품질 검증 (필수, 2026-11-28)
작업 전 `.agents/skills/ecc-project-quality/SKILL.md`를 읽고 적용한다. 변경 전 기준값을 확보하고 변경 후 동일 조건에서 측정한다. 기존 CI, 보안 및 운영 규칙은 유지한다. 검증 실패 시 배포하지 않으며 미측정은 미측정으로 표시한다. 코드/콘텐츠 품질, 테스트, 성능, 실제 게시/배포 및 기기 검증을 구분하고 증거 링크를 기록한다. 외부 ECC 설치 스크립트·훅·유료 서비스는 자동 실행하지 않는다.

## 한국어 개발 이력 작성 규칙 (필수, 2026-11-28)
신규 PR 제목·본문, 커밋 메시지, 이슈 제목·본문·댓글, 소스 주석, 개발 문서, 작업 보고, 자체 제작 로그와 작업 흐름의 사용자 표시 이름은 한국어로 작성한다. 코드 식별자, 외부 API 계약, 공식 제품명, 외부 라이브러리 원본 오류 및 호환성에 필요한 식별용 접두사는 유지한다. 기존 이력을 강제 재작성하지 않는다. 자동화 및 후속 작업에도 동일 규칙을 적용한다.
