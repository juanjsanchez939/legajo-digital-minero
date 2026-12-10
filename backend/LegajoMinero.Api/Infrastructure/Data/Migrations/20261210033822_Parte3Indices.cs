using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace LegajoMinero.Api.Infrastructure.Data.Migrations
{
    /// <inheritdoc />
    public partial class Parte3Indices : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropIndex(
                name: "IX_alertas_id_documento",
                table: "alertas");

            migrationBuilder.AlterColumn<string>(
                name: "tipo_alerta",
                table: "alertas",
                type: "character varying(20)",
                maxLength: 20,
                nullable: false,
                oldClrType: typeof(string),
                oldType: "character varying(20)",
                oldMaxLength: 20,
                oldDefaultValue: "DASHBOARD");

            migrationBuilder.CreateIndex(
                name: "IX_usuarios_nombre_completo",
                table: "usuarios",
                column: "nombre_completo");

            migrationBuilder.CreateIndex(
                name: "IX_alertas_id_documento_dias_anticipacion_origen_fecha_envio",
                table: "alertas",
                columns: new[] { "id_documento", "dias_anticipacion", "origen", "fecha_envio" });
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropIndex(
                name: "IX_usuarios_nombre_completo",
                table: "usuarios");

            migrationBuilder.DropIndex(
                name: "IX_alertas_id_documento_dias_anticipacion_origen_fecha_envio",
                table: "alertas");

            migrationBuilder.AlterColumn<string>(
                name: "tipo_alerta",
                table: "alertas",
                type: "character varying(20)",
                maxLength: 20,
                nullable: false,
                defaultValue: "DASHBOARD",
                oldClrType: typeof(string),
                oldType: "character varying(20)",
                oldMaxLength: 20);

            migrationBuilder.CreateIndex(
                name: "IX_alertas_id_documento",
                table: "alertas",
                column: "id_documento");
        }
    }
}
