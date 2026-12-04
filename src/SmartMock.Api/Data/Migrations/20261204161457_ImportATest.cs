using System.Collections.Generic;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace SmartMock.Api.Data.Migrations
{
    /// <inheritdoc />
    public partial class ImportATest : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropCheckConstraint(
                name: "ck_sources_kind",
                table: "sources");

            migrationBuilder.DropCheckConstraint(
                name: "ck_questions_origin",
                table: "questions");

            migrationBuilder.AddColumn<string>(
                name: "purpose",
                table: "sources",
                type: "text",
                nullable: false,
                defaultValue: "generate");

            migrationBuilder.AddColumn<List<string>>(
                name: "dropped_options",
                table: "questions",
                type: "text[]",
                nullable: false,
                defaultValueSql: "'{}'");

            migrationBuilder.AddColumn<List<string>>(
                name: "import_flags",
                table: "questions",
                type: "text[]",
                nullable: false,
                defaultValueSql: "'{}'");

            migrationBuilder.AddCheckConstraint(
                name: "ck_sources_kind",
                table: "sources",
                sql: "kind in ('text', 'url', 'file', 'photos')");

            migrationBuilder.AddCheckConstraint(
                name: "ck_sources_purpose",
                table: "sources",
                sql: "purpose in ('generate', 'import')");

            migrationBuilder.AddCheckConstraint(
                name: "ck_questions_origin",
                table: "questions",
                sql: "origin in ('manual', 'basic', 'imported')");
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropCheckConstraint(
                name: "ck_sources_kind",
                table: "sources");

            migrationBuilder.DropCheckConstraint(
                name: "ck_sources_purpose",
                table: "sources");

            migrationBuilder.DropCheckConstraint(
                name: "ck_questions_origin",
                table: "questions");

            migrationBuilder.DropColumn(
                name: "purpose",
                table: "sources");

            migrationBuilder.DropColumn(
                name: "dropped_options",
                table: "questions");

            migrationBuilder.DropColumn(
                name: "import_flags",
                table: "questions");

            migrationBuilder.AddCheckConstraint(
                name: "ck_sources_kind",
                table: "sources",
                sql: "kind in ('text', 'url', 'file')");

            migrationBuilder.AddCheckConstraint(
                name: "ck_questions_origin",
                table: "questions",
                sql: "origin in ('manual', 'basic')");
        }
    }
}
